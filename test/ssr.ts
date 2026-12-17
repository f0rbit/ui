/**
 * SSR smoke (`bun run test:ssr`, part of `gate`): server-renders one case per
 * exported component and fails on a throw, a missing case, an empty render
 * (unless EMPTY_OK), or a case key that isn't an export.
 *
 * Runs as a plain bun script, not under `bun test`: the test preload pins Solid
 * to its browser build and compiles JSX with `generate: "dom"`. Here bun's
 * default `node` condition resolves `@solidjs/web` to its server build, and
 * .tsx under src/, test/ or spike/ is compiled through `compileSolid` with
 * `generate: "ssr", hydratable: true` (the settings the published server build
 * uses).
 *
 * Solid 2 reset: none between cases. Every `renderToString` call installs a
 * fresh `sharedConfig.context` and a fresh root owner, and hydration keys are
 * owner-scoped, so they restart with each render (the 1.x per-case
 * `sharedConfig.context` reset was folded into the render).
 *
 * Flags for scoped mid-port runs (the default entry drags in every unported
 * component, so mid-port point these at spike/):
 *   --entry <path>   barrel to read exported components from (default src/index.tsx)
 *   --cases <path>   case file (default test/ssr-cases.tsx)
 *   --only <A,B>     restrict the run to these exported names (also validates them)
 */
import { plugin } from "bun";
import { resolve as resolve_path } from "node:path";
import { pathToFileURL } from "node:url";
import { compileSolid } from "../scripts/solid-compile";
import type { JSX } from "@solidjs/web";

type Cases = Record<string, () => JSX.Element>;

const repoRoot = resolve_path(import.meta.dir, "..");
const usage = "usage: bun test/ssr.ts [--entry <barrel>] [--cases <file>] [--only <Name,Name>]";

function fail(text: string): never {
	process.stderr.write(`${text}\n`);
	process.exit(1);
}

type Flags = { entry: string; cases: string; only: string[] | null };

const parseFlags = (args: string[]): Flags => {
	const flags: Flags = { entry: "src/index.tsx", cases: "test/ssr-cases.tsx", only: null };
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

const flags = parseFlags(
	// --render belongs to test/hydration.ts's child invocation; ignored here for symmetry.
	Bun.argv.slice(2).filter((arg) => arg !== "--render"),
);

plugin({
	name: "solid-ssr",
	setup(build) {
		build.onLoad({ filter: /\/(src|test|spike)\/.*\.tsx$/ }, async (args) => ({
			contents: await compileSolid(await Bun.file(args.path).text(), args.path, {
				generate: "ssr",
				hydratable: true,
				dev: false,
			}),
			loader: "js",
		}));
	},
});

const web = await import("@solidjs/web");
const library = (await import(pathToFileURL(resolve_path(repoRoot, flags.entry)).href)) as Record<string, unknown>;
const { cases } = (await import(pathToFileURL(resolve_path(repoRoot, flags.cases)).href)) as {
	cases: Partial<Cases>;
};

if (!web.isServer) {
	process.stderr.write("ssr smoke: @solidjs/web did not resolve to the server build\n");
	process.exit(1);
}

/** Portalled or closed-by-default components may legitimately render no markup on the server. */
const EMPTY_OK = new Set(["Modal", "Toaster", "CommandPalette", "AlertDialog", "AlertDialogHost"]);

/** Exported components: PascalCase function exports. */
const components = Object.entries(library)
	.filter(([name, value]) => /^[A-Z]/.test(name) && typeof value === "function")
	.map(([name]) => name)
	.toSorted();

const selected = flags.only;
for (const name of selected ?? []) {
	if (!components.includes(name)) fail(`ssr smoke: --only "${name}" is not an exported component of ${flags.entry}`);
}
/** `--only` narrows both the missing-case scan and the rendered set; unselected cases aren't flagged. */
const considered = selected ? components.filter((name) => selected.includes(name)) : components;

/** A render that throws rejects the promise (the executor's throw), so no try/catch is needed. */
const renderOne = async (name: string): Promise<string | null> => {
	const render = cases[name];
	if (!render) return `${name}: no case in ${flags.cases}`;
	return new Promise<string>((resolve) => {
		resolve(web.renderToString(render));
	}).then(
		(html) => (html.length === 0 && !EMPTY_OK.has(name) ? `${name}: rendered nothing` : null),
		(error: unknown) => `${name}: ${error instanceof Error ? error.message : String(error)}`,
	);
};

const results = await Promise.all(considered.map(renderOne));
const failures = results.filter((result): result is string => result !== null);
for (const name of Object.keys(cases)) {
	if (selected && !selected.includes(name)) continue;
	if (!components.includes(name)) failures.push(`${name}: case for a name that isn't an exported component`);
}

if (failures.length > 0) {
	process.stderr.write(`ssr smoke: ${String(failures.length)} failure(s)\n${failures.join("\n")}\n`);
	process.exit(1);
}
process.stdout.write(
	`ssr smoke: ${String(considered.length)} components rendered on the server (entry ${flags.entry}, cases ${flags.cases})\n`,
);
