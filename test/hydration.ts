/**
 * Hydration harness (`bun run test:hydration`, part of `gate`): server-renders every case in
 * `test/hydration-cases.tsx`, then hydrates that markup in happy-dom with Solid's browser build
 * and fails on a hydration error or on markup the client had to recreate.
 *
 * Why two processes: one process resolves `solid-js` to ONE build. The server render needs the
 * server build + `generate: "ssr"`, hydration needs the browser build + `generate: "dom"`, both
 * `hydratable`. So the default mode spawns `bun test/hydration.ts --render` (server side, prints
 * `{ name: html }` JSON) and then hydrates each case itself.
 *
 * What it catches: a slot prop read twice (e.g. `<Show when={props.x}>{props.x}</Show>`) evaluates
 * the caller's JSX twice. The server emits only the second copy's hydration key while the client
 * claims the first, so hydration throws "Hydration Mismatch" — or, where the read is outside a
 * claim, Solid builds fresh nodes next to the server ones and the element count grows.
 */
import { transformAsync } from "@babel/core";
import { plugin } from "bun";
import { dirname, join } from "node:path";
import type { JSX } from "solid-js";

type Cases = Record<string, () => JSX.Element>;
type Generate = "ssr" | "dom";

const solidJsx = (generate: Generate) => {
	plugin({
		name: `solid-hydration-${generate}`,
		setup(build) {
			build.onLoad({ filter: /\/(src|test)\/.*\.tsx$/ }, async (args) => {
				const source = await Bun.file(args.path).text();
				const result = await transformAsync(source, {
					filename: args.path,
					babelrc: false,
					configFile: false,
					presets: [
						["babel-preset-solid", { generate, hydratable: true }],
						["@babel/preset-typescript", { onlyRemoveTypeImports: true }],
					],
				});
				return { contents: result?.code ?? "", loader: "js" };
			});
		},
	});
};

const renderOnServer = async () => {
	solidJsx("ssr");
	const web = await import("solid-js/web");
	const { cases }: { cases: Cases } = await import("./hydration-cases");
	if (!web.isServer) {
		process.stderr.write("hydration: --render did not resolve solid-js/web to the server build\n");
		process.exit(1);
	}
	const html = Object.fromEntries(Object.entries(cases).map(([name, render]) => [name, web.renderToString(render)]));
	process.stdout.write(JSON.stringify(html));
};

const serverHtml = async (): Promise<Partial<Record<string, string>>> => {
	const child = Bun.spawn(["bun", join(import.meta.dir, "hydration.ts"), "--render"], {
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

/** Pin bare solid-js imports to the browser dev build (same trick as test/setup.ts). */
const solidBrowserBuild = () => {
	const solidRoot = dirname(Bun.resolveSync("solid-js/package.json", import.meta.dir));
	const serverBuild = /\/solid-js\/((?:web|store)\/)?dist\/server\.js$/;
	plugin({
		name: "solid-hydration-browser",
		setup(build) {
			build.onLoad({ filter: serverBuild }, (args) => {
				const subpath = serverBuild.exec(args.path)?.[1] ?? "";
				return { contents: `export * from ${JSON.stringify(join(solidRoot, subpath, "dist/dev.js"))};`, loader: "js" };
			});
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
	solidBrowserBuild();
	solidJsx("dom");
	const web = await import("solid-js/web");
	const { sharedConfig } = await import("solid-js");
	const { cases }: { cases: Cases } = await import("./hydration-cases");

	const failures: string[] = [];
	// Solid's dev build reports some hydration problems through the console rather than throwing.
	const reported: string[] = [];
	const original = { error: console.error, warn: console.warn };
	const capture = (...args: unknown[]) => {
		reported.push(args.map(message).join(" "));
	};
	console.error = capture;
	console.warn = capture;

	for (const [name, render] of Object.entries(cases)) {
		const markup = html[name];
		if (markup === undefined || markup.length === 0) {
			failures.push(`${name}: no server markup`);
			continue;
		}
		reported.length = 0;
		// A failed hydration leaves `done` set (later cases would skip hydrating); start each case clean.
		Object.assign(sharedConfig, { done: false, context: undefined, registry: undefined, effects: undefined });
		Reflect.set(globalThis, "_$HY", { events: [], completed: new WeakSet(), r: {}, done: false });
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
		if (outcome.error !== null) failures.push(`${name}: threw during hydration — ${outcome.error.split("\n")[0]}`);
		for (const line of reported) failures.push(`${name}: reported during hydration — ${line.split("\n")[0]}`);
		if (outcome.error === null && after !== before) {
			failures.push(`${name}: DOM changed while hydrating (server ${before} → client ${after})`);
		}
		outcome.dispose?.();
		root.remove();
	}
	console.error = original.error;
	console.warn = original.warn;

	if (failures.length > 0) {
		process.stderr.write(`hydration: ${String(failures.length)} failure(s)\n${failures.join("\n")}\n`);
		process.exit(1);
	}
	process.stdout.write(`hydration: ${String(Object.keys(cases).length)} cases hydrated cleanly\n`);
};

await (process.argv.includes("--render") ? renderOnServer() : hydrateOnClient());
