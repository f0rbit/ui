/**
 * Four bundles + a d.ts rollup, same dist file set as the 0.5.0 build:
 *
 * - dist/index.js  — client, Solid-compiled (generate "dom")
 * - dist/server.js — server, Solid-compiled (generate "ssr", hydratable)
 * - dist/index.jsx / dist/server.jsx — types stripped, JSX PRESERVED for the
 *   `solid` condition: no plugin is registered on these builds, the tsconfig's
 *   `jsx: "preserve"` keeps JSX and the consumer's compiler does the transform
 * - dist/index.d.ts — rollup-dts bundle
 *
 * The entry defaults to src/index.tsx and can be overridden with UI_ENTRY (the
 * Phase 0 spike builds `UI_ENTRY=spike/entry.tsx`). Output names are pinned to
 * index/server regardless of the entry's basename, so the dist file set — and
 * therefore the package.json exports map — is identical for both entries.
 */
import { defineConfig, type Options } from "tsup";
import { solidEsbuildPlugin } from "./scripts/solid-esbuild-plugin";

const entry = process.env.UI_ENTRY ?? "src/index.tsx";

/** solid-js stays external — the bundles must inline no copy of Solid. */
const external = ["solid-js", "solid-js/*", "@solidjs/web", "@solidjs/web/*", "@solidjs/signals", "@solidjs/signals/*"];

const compiled = (name: string, generate: "dom" | "ssr"): Options => ({
	entry: { [name]: entry },
	outDir: "dist",
	format: "esm",
	splitting: false,
	platform: generate === "ssr" ? "node" : "browser",
	// drop_console, as in the 0.5.0 preset build.
	esbuildOptions: (options) => {
		options.drop = ["console"];
	},
	external,
	esbuildPlugins: [solidEsbuildPlugin({ generate, hydratable: generate === "ssr" })],
});

const preserved = (name: string): Options => ({
	entry: { [name]: entry },
	outDir: "dist",
	format: "esm",
	splitting: false,
	platform: name === "server" ? "node" : "browser",
	outExtension: () => ({ js: ".jsx" }),
	esbuildOptions: (options) => {
		options.drop = ["console"];
		// tsup does not forward tsconfig's `jsx: "preserve"`: without this esbuild lowers the JSX to
		// React.createElement and the `solid` condition would ship a bundle no Solid compiler can fix.
		options.jsx = "preserve";
	},
	external,
});

/** The docs-kit entries Astro configs and site scripts load in plain Node. Everything else in
 * src/starlight and src/landing ships as source. */
const kit: Options = {
	entry: {
		"starlight/index": "src/starlight/index.ts",
		"starlight/check-samples": "src/starlight/check-samples.ts",
		"starlight/check-glyphs": "src/starlight/check-glyphs.ts",
	},
	outDir: "dist",
	format: "esm",
	splitting: false,
	platform: "node",
	external: ["astro", "astro/*", "@astrojs/*", "typescript"],
	dts: true,
};

/** Widen the d.ts program's rootDir for an entry outside src/ (the spike barrel): its
 * graph pulls in src/ too, so rootDir must cover both spike/ and src/. */
const dtsOptions = entry.startsWith("spike/") ? { compilerOptions: { rootDir: "." } } : true;

export default defineConfig([
	{ ...compiled("index", "dom"), clean: true, dts: dtsOptions },
	compiled("server", "ssr"),
	preserved("index"),
	preserved("server"),
	kit,
]);
