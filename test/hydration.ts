/**
 * Hydration harness (`bun run test:hydration`, part of `gate`): server-renders every case in the
 * given case file, then hydrates that markup in happy-dom with Solid's browser build and fails on
 * a hydration error, a console-reported hydration problem, or markup the client had to recreate.
 *
 * Why two processes: one process resolves `solid-js` and `@solidjs/web` to ONE build. The server
 * render needs the server builds + `generate: "ssr"`, hydration needs the browser builds +
 * `generate: "dom"`, both `hydratable`. So the default mode spawns `bun test/hydration.ts --render`
 * (server side, prints `{ name: html }` JSON, flags forwarded) and then hydrates each case itself.
 *
 * Solid 2 reset: one `hydrate()` root per case with a FRESH `globalThis._$HY` payload
 * (`{ events, completed, r }`). `hydrate()` rebuilds `sharedConfig.registry` from the markup's
 * `_hk` attributes and re-arms the hydration state itself; a spent `done` flag would make it fall
 * back to a client render, which would recreate the DOM and fail the shape check. Hydration keys
 * are owner-scoped, so they restart with each root. There is no `solid-js/internal` reset hook to
 * call (checked 2.0.5) — the fresh payload is the mechanism.
 *
 * What it catches: a slot prop read twice (e.g. `<Show when={props.x}>{props.x}</Show>`) evaluates
 * the caller's JSX twice. The server emits only the second copy's hydration key while the client
 * claims the first, so hydration throws "Hydration Mismatch" — or, where the read is outside a
 * claim, Solid builds fresh nodes next to the server ones and the element count grows.
 *
 * `checks` (same file) assert on the hydrated DOM. Form values are the reason: browsers ignore a
 * `value` attribute on <textarea>/<select> and Solid skips property writes while hydrating, so a
 * bound value only shows if the component puts it in the markup AND syncs `.value` afterwards.
 *
 * Flags for scoped mid-port runs (forwarded to the --render child):
 *   --entry <path>   barrel the case file's components come from (default src/index.tsx)
 *   --cases <path>   case file (default test/hydration-cases.tsx)
 *   --only <A,B>     restrict the run to these case names (also validates them)
 */
import { plugin } from "bun";
import { dirname, join, resolve as resolve_path } from "node:path";
import { pathToFileURL } from "node:url";
import { compileSolid } from "../scripts/solid-compile";
import type { JSX } from "@solidjs/web";

type Cases = Record<string, () => JSX.Element>;
/** Runs on the server markup as parsed (first paint, before any JS) and again after hydrating. */
type Checks = Partial<Record<string, (root: Element, phase: "server" | "hydrated") => string[]>>;
type Generate = "ssr" | "dom";
type Flags = { entry: string; cases: string; only: string[] | null };

const repoRoot = resolve_path(import.meta.dir, "..");
const usage = "usage: bun test/hydration.ts [--render] [--entry <barrel>] [--cases <file>] [--only <Name,Name>]";

function fail(text: string): never {
	process.stderr.write(`${text}\n`);
	process.exit(1);
}

const parseFlags = (args: string[]): Flags => {
	const flags: Flags = { entry: "src/index.tsx", cases: "test/hydration-cases.tsx", only: null };
	for (let i = 0; i < args.length; i += 2) {
		const flag = args.at(i);
		const value = args.at(i + 1);
		if (value === undefined) fail(`${usage}\nmissing value for ${String(flag)}`);
		if (flag === "--entry") flags.entry = value;
		else if (flag === "--cases") flags.cases = value;
		else if (flag === "--only")
			flags.only = value
				.split(",")
				.map((name) => name.trim())
				.filter((name) => name !== "");
		else fail(`${usage}\nunknown flag ${String(flag)}`);
	}
	return flags;
};

const flags = parseFlags(Bun.argv.slice(2).filter((arg) => arg !== "--render"));

const caseUrl = (cases_path: string) => pathToFileURL(resolve_path(repoRoot, cases_path)).href;
const compileTsx = (generate: Generate, dev: boolean) => {
	plugin({
		name: `solid-hydration-${generate}`,
		setup(build) {
			build.onLoad({ filter: /\/(src|test|spike)\/.*\.tsx$/ }, async (args) => ({
				contents: await compileSolid(await Bun.file(args.path).text(), args.path, {
					generate,
					hydratable: true,
					dev,
				}),
				loader: "js",
			}));
		},
	});
};

const renderOnServer = async () => {
	compileTsx("ssr", true);
	const web = await import("@solidjs/web");
	const { cases }: { cases: Cases } = (await import(caseUrl(flags.cases))) as { cases: Cases };
	if (!web.isServer) {
		process.stderr.write("hydration: --render did not resolve @solidjs/web to the server build\n");
		process.exit(1);
	}
	const html = Object.fromEntries(Object.entries(cases).map(([name, render]) => [name, web.renderToString(render)]));
	process.stdout.write(JSON.stringify(html));
};

const serverHtml = async (): Promise<Partial<Record<string, string>>> => {
	const childArgs = [
		"bun",
		join(import.meta.dir, "hydration.ts"),
		"--render",
		"--entry",
		flags.entry,
		"--cases",
		flags.cases,
	];
	if (flags.only) childArgs.push("--only", flags.only.join(","));
	const child = Bun.spawn(childArgs, {
		stdout: "pipe",
		stderr: "inherit",
	});
	const [out, code] = await Promise.all([new Response(child.stdout).text(), child.exited]);
	if (code !== 0) {
		process.stderr.write(`hydration: server render exited ${String(code)}\n`);
		process.exit(1);
	}
	const parsed: unknown = JSON.parse(out);
	if (typeof parsed !== "object" || parsed === null) {
		process.stderr.write("hydration: server render printed no JSON object\n");
		process.exit(1);
	}
	return Object.fromEntries(Object.entries(parsed).map(([name, html]) => [name, String(html)]));
};

/** Pin bare solid-js / @solidjs-web imports to the browser dev builds (both have server mains). */
const solidBrowserBuilds = () => {
	const solidRoot = dirname(dirname(Bun.resolveSync("solid-js", import.meta.dir)));
	const webRoot = dirname(dirname(Bun.resolveSync("@solidjs/web", import.meta.dir)));
	const signalsRoot = dirname(dirname(dirname(Bun.resolveSync("@solidjs/signals", import.meta.dir))));
	const redirects: [RegExp, string][] = [
		[/\/solid-js\/dist\/server(\.dev|\.observe)?\.js$/, join(solidRoot, "dist", "solid.dev.js")],
		[/\/@solidjs\/web\/dist\/server(\.dev|\.observe)?\.js$/, join(webRoot, "dist", "web.dev.js")],
		// The dev build of solid-js requires @solidjs/signals' dev build (its `DEV` diagnostics export).
		[/\/@solidjs\/signals\/dist\/prod\/index\.js$/, join(signalsRoot, "dist", "dev.js")],
		[/\/@solidjs\/signals\/dist\/prod\/attribution\.js$/, join(signalsRoot, "dist", "dev.attribution.js")],
	];
	plugin({
		name: "solid-hydration-browser",
		setup(build) {
			build.onLoad(
				{
					filter:
						/\/(solid-js|@solidjs\/web)\/dist\/server(\.dev|\.observe)?\.js$|\/@solidjs\/signals\/dist\/prod\/(index|attribution)\.js$/,
				},
				(args) => {
					const redirect = redirects.find(([filter]) => filter.test(args.path));
					if (redirect === undefined) fail(`hydration: unexpected server build ${args.path}`);
					return { contents: `export * from ${JSON.stringify(redirect[1])};`, loader: "js" };
				},
			);
		},
	});
};

/** Tag names in document order — a recreated slot shows up as extra entries. */
const elementTags = (root: Element) => [...root.querySelectorAll("*")].map((el) => el.localName).join(",");
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

const hydrateOnClient = async () => {
	const html = await serverHtml();
	const { GlobalRegistrator } = await import("@happy-dom/global-registrator");
	GlobalRegistrator.register();
	solidBrowserBuilds();
	compileTsx("dom", true);
	const web = await import("@solidjs/web");
	const { cases, checks }: { cases: Cases; checks?: Checks } = (await import(caseUrl(flags.cases))) as {
		cases: Cases;
		checks?: Checks;
	};

	const selected = flags.only;
	for (const name of selected ?? []) {
		if (!(name in cases)) fail(`hydration: --only "${name}" is not a case in ${flags.cases}`);
	}
	const caseEntries = Object.entries(cases).filter(([name]) => !selected || selected.includes(name));
	for (const name of Object.keys(checks ?? {})) {
		if (selected && !selected.includes(name)) continue;
		if (!(name in cases)) {
			process.stderr.write(`hydration: check "${name}" has no case\n`);
			process.exit(1);
		}
	}

	const failures: string[] = [];
	// Solid's dev build reports some hydration problems through the console rather than throwing.
	const reported: string[] = [];
	const original = { error: console.error, warn: console.warn };
	const capture = (...args: unknown[]) => {
		reported.push(args.map(message).join(" "));
	};
	console.error = capture;
	console.warn = capture;

	for (const [name, render] of caseEntries) {
		const markup = html[name];
		if (markup === undefined || markup.length === 0) {
			failures.push(`${name}: no server markup`);
			continue;
		}
		reported.length = 0;
		// A failed hydration leaves `done` set (later cases would skip hydrating); start each case
		// with a fresh payload (see the Solid 2 reset note in the header).
		Reflect.set(globalThis, "_$HY", { events: [], completed: new WeakSet(), r: {} });
		const firstPaint = document.createElement("div");
		firstPaint.innerHTML = markup;
		for (const problem of checks?.[name]?.(firstPaint, "server") ?? [])
			failures.push(`${name} (server markup): ${problem}`);
		const root = document.createElement("div");
		root.innerHTML = markup;
		document.body.append(root);
		const before = elementTags(root);
		const outcome = await new Promise<() => void>((resolve) => {
			resolve(web.hydrate(render, root));
		}).then(
			(dispose) => ({ dispose, error: null }),
			(error: unknown) => ({ dispose: null, error: message(error) }),
		);
		const after = elementTags(root);
		if (outcome.error !== null)
			failures.push(`${name}: threw during hydration — ${outcome.error.split("\n").at(0) ?? ""}`);
		if (outcome.error === null && after !== before) {
			failures.push(`${name}: DOM changed while hydrating (server ${before} → client ${after})`);
		}
		// Hydration completion settles in a macrotask after hydrate() returns: verifyHydration (the
		// unclaimed-server-node warning), the completion `flush()` (which lands post-hydration
		// property syncs the form-value checks assert on) and `_$HY.done` all land there. Let it
		// run while this case's registry is still live, before the next case replaces `_$HY`, so
		// the warning is still attributed to this case.
		await new Promise<void>((settled) => {
			setTimeout(settled, 0);
		});
		for (const line of reported) failures.push(`${name}: reported during hydration — ${line.split("\n").at(0) ?? ""}`);
		for (const problem of checks?.[name]?.(root, "hydrated") ?? []) failures.push(`${name} (hydrated): ${problem}`);
		// The disposer empties the root, so it runs after the hydrated checks.
		outcome.dispose?.();
		root.remove();
	}
	console.error = original.error;
	console.warn = original.warn;

	if (failures.length > 0) {
		process.stderr.write(`hydration: ${String(failures.length)} failure(s)\n${failures.join("\n")}\n`);
		process.exit(1);
	}
	process.stdout.write(
		`hydration: ${String(caseEntries.length)} cases hydrated cleanly (entry ${flags.entry}, cases ${flags.cases})\n`,
	);
};

await (Bun.argv.includes("--render") ? renderOnServer() : hydrateOnClient());
