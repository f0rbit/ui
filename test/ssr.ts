/**
 * SSR smoke (`bun run test:ssr`, part of `gate`): server-renders every exported
 * component with `renderToString` and fails on a throw or a missing case.
 *
 * Runs as a plain bun script, not under `bun test`: the test preload pins Solid to
 * its browser build and compiles JSX with `generate: "dom"`. Here bun's default
 * `node` condition already resolves Solid's server build, and .tsx under src/ and
 * test/ is compiled with `generate: "ssr"` (hydratable, as the published server build is).
 */
import { transformAsync } from "@babel/core";
import { plugin } from "bun";

plugin({
	name: "solid-ssr",
	setup(build) {
		build.onLoad({ filter: /\/(src|test)\/.*\.tsx$/ }, async (args) => {
			const source = await Bun.file(args.path).text();
			const result = await transformAsync(source, {
				filename: args.path,
				babelrc: false,
				configFile: false,
				presets: [
					["babel-preset-solid", { generate: "ssr", hydratable: true }],
					["@babel/preset-typescript", { onlyRemoveTypeImports: true }],
				],
			});
			return { contents: result?.code ?? "", loader: "js" };
		});
	},
});

const web = await import("solid-js/web");
const library: Record<string, unknown> = await import("../src/index");
const { cases } = await import("./ssr-cases");

if (!web.isServer) {
	process.stderr.write("ssr smoke: solid-js/web did not resolve to the server build\n");
	process.exit(1);
}

/** Portalled or closed-by-default components may legitimately render no markup on the server. */
const EMPTY_OK = new Set(["Modal", "Toaster", "CommandPalette", "AlertDialog", "AlertDialogHost"]);

/** Exported components: PascalCase function exports. */
const components = Object.entries(library)
	.filter(([name, value]) => /^[A-Z]/.test(name) && typeof value === "function")
	.map(([name]) => name)
	.toSorted();

/** A render that throws rejects the promise (the executor's throw), so no try/catch is needed. */
const renderOne = async (name: string): Promise<string | null> => {
	const render = cases[name];
	if (!render) return `${name}: no case in test/ssr-cases.tsx`;
	return new Promise<string>((resolve) => {
		resolve(web.renderToString(render));
	}).then(
		(html) => (html.length === 0 && !EMPTY_OK.has(name) ? `${name}: rendered nothing` : null),
		(error: unknown) => `${name}: ${error instanceof Error ? error.message : String(error)}`,
	);
};

const results = await Promise.all(components.map(renderOne));
const failures = results.filter((result): result is string => result !== null);
for (const name of Object.keys(cases)) {
	if (!components.includes(name)) failures.push(`${name}: case for a name that isn't an exported component`);
}

if (failures.length > 0) {
	process.stderr.write(`ssr smoke: ${String(failures.length)} failure(s)\n${failures.join("\n")}\n`);
	process.exit(1);
}
process.stdout.write(`ssr smoke: ${String(components.length)} components rendered on the server\n`);
