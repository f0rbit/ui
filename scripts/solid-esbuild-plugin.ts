/**
 * The build-side esbuild plugin: compiles every .tsx through the shared
 * `compileSolid`, so tests, runners and the build share one babel
 * configuration. The JSX-preserved builds (the `solid` condition) do NOT
 * register this plugin — their .tsx keeps its JSX and the consumer's compiler
 * does the Solid transform downstream.
 */
import type { Plugin } from "esbuild";
import { compileSolid, type GenerateMode } from "./solid-compile";

export type SolidEsbuildPluginOptions = {
	generate: GenerateMode;
	hydratable: boolean;
};

export const solidEsbuildPlugin = ({ generate, hydratable }: SolidEsbuildPluginOptions): Plugin => ({
	name: "solid",
	setup: (build) => {
		build.onLoad({ filter: /\.tsx$/ }, async (args) => {
			const source = await Bun.file(args.path).text();
			const contents = await compileSolid(source, args.path, {
				generate,
				hydratable,
				dev: false,
			});
			return contents.length > 0
				? { contents, loader: "js" }
				: { errors: [{ text: `solid: compiled nothing from ${args.path}`, location: { file: args.path } }] };
		});
	},
});
