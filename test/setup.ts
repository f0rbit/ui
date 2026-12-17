/**
 * `bun test` preload (see bunfig.toml): a happy-dom global DOM, Solid 2's
 * browser dev builds, JSX compilation through scripts/solid-compile.ts, and
 * Solid dev diagnostics surfaced as test failures.
 *
 * - DOM: `@happy-dom/global-registrator` installs window/document as globals.
 *   happy-dom's Element.textContent setter skips the child for falsy values
 *   (`textContent = 0` must create the text node "0" per spec) — patched
 *   below, or every dynamic `{0}`-initial text child renders empty and the
 *   next update crashes on the missing node.
 * - Solid resolution: bun resolves with the `node` condition, which serves the
 *   SSR builds (`solid-js`/`@solidjs/web` dist/server.js,
 *   `@solidjs/signals` dist/prod/index.js). The plugin pins every bare import
 *   of the three packages — from components, tests, the testing library and
 *   each other — onto ONE browser dev build each (`solid.dev.js`,
 *   `web.dev.js`, `signals/dist/dev.js`), then asserts at boot that the dev
 *   builds and a single instance of each actually loaded.
 * - JSX: .tsx files under src/ and test/ go through `compileSolid`
 *   (generate "dom", hydratable false, dev true).
 * - Diagnostics: the dev builds report structured findings
 *   (`STRICT_READ_UNTRACKED`, `REACTIVE_WRITE_IN_OWNED_SCOPE`, ...) on
 *   `OBSERVE.diagnostics`. Every test fails on any diagnostic whose code is
 *   not allowlisted via `allowDiagnostic(code)`; the allowlist starts empty.
 */
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { plugin } from "bun";
import { afterEach } from "bun:test";
import { dirname, join } from "node:path";
import { compileSolid } from "../scripts/solid-compile";
import type { DiagnosticEvent } from "@solidjs/signals";

GlobalRegistrator.register();

const textDescriptor = Object.getOwnPropertyDescriptor(window.Element.prototype, "textContent");
if (textDescriptor?.get && textDescriptor.set) {
	// A DOM prototype accessor irreducibly needs the receiver; happy-dom's falsy
	// textContent bug otherwise breaks every dynamic `{0}`-initial text child.
	/* eslint-disable @typescript-eslint/unbound-method, functional/no-this-expressions */
	const happySetText = textDescriptor.set;
	Object.defineProperty(window.Element.prototype, "textContent", {
		get: textDescriptor.get,
		set(value: unknown) {
			happySetText.call(this, value == null ? "" : String(value as string | number | boolean | bigint | symbol));
		},
		configurable: true,
	});
	/* eslint-enable @typescript-eslint/unbound-method, functional/no-this-expressions */
}

const solidRoot = dirname(Bun.resolveSync("solid-js/package.json", import.meta.dir));
const webRoot = dirname(Bun.resolveSync("@solidjs/web/package.json", import.meta.dir));
const signalsRoot = dirname(Bun.resolveSync("@solidjs/signals/package.json", import.meta.dir));

const devBuilds: Array<{ filter: RegExp; target: string }> = [
	{
		filter: /\/solid-js\/dist\/server(?:\.dev)?\.js$/,
		target: join(solidRoot, "dist", "solid.dev.js"),
	},
	{
		filter: /\/@solidjs\/web\/dist\/server(?:\.dev)?\.js$/,
		target: join(webRoot, "dist", "web.dev.js"),
	},
	{
		filter: /\/@solidjs\/signals\/dist\/prod\/index\.js$/,
		target: join(signalsRoot, "dist", "dev.js"),
	},
];

plugin({
	name: "solid-test",
	setup(build) {
		for (const redirect of devBuilds) {
			build.onLoad({ filter: redirect.filter }, () => ({
				contents: `export * from ${JSON.stringify(redirect.target)};`,
				loader: "js",
			}));
		}
		build.onLoad({ filter: /\/(src|test)\/.*\.tsx$/ }, async (args) => {
			const source = await Bun.file(args.path).text();
			const contents = await compileSolid(source, args.path, {
				generate: "dom",
				hydratable: false,
				dev: true,
			});
			return { contents, loader: "js" };
		});
	},
});

const reported: Array<DiagnosticEvent> = [];
const allowedCodes = new Set<string>();

/** Allow a diagnostic code for the tests that legitimately trigger it. */
export function allowDiagnostic(code: string): void {
	allowedCodes.add(code);
}

afterEach(() => {
	const findings = reported.filter((event) => !allowedCodes.has(event.code));
	reported.length = 0;
	if (findings.length === 0) return;
	const lines = findings.map((event) => {
		const where = event.ownerPath ? ` in ${event.ownerPath.join(" › ")}` : "";
		return `[${event.code}] ${event.message}${where}`;
	});
	return Promise.reject(
		new Error(
			`${String(findings.length)} Solid dev diagnostic(s) — fix the cause, never suppress:\n${lines.join("\n")}`,
		),
	);
});

await boot();

async function boot(): Promise<void> {
	const solid = await import("solid-js");
	const web = await import("@solidjs/web");
	const signals = await import("@solidjs/signals");
	const issues: Array<string> = [];
	if (!solid.DEV) {
		issues.push("solid-js resolved to a non-dev build — the dist/solid.dev.js redirect failed");
	}
	if (!signals.DEV) {
		issues.push("@solidjs/signals resolved to a non-dev build — the dist/dev.js redirect failed");
	}
	if (web.isServer) {
		issues.push("@solidjs/web resolved to the server build — the dist/web.dev.js redirect failed");
	}
	if (solid.createComponent !== web.createComponent) {
		issues.push("two solid-js instances loaded");
	}
	if (signals.createSignal !== solid.createSignal) {
		issues.push("two @solidjs/signals instances loaded");
	}
	if (issues.length > 0) {
		await Promise.reject(new Error(`Solid test harness broken — ${issues.join("; ")}`));
		return;
	}
	solid.OBSERVE?.diagnostics.subscribe((event) => {
		reported.push(event);
	});
}
