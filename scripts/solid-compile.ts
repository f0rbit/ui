/**
 * The ONE Solid JSX compile function: the bun test preload, the SSR/hydration
 * runners and the build plugin all compile through here, so the babel
 * configuration lives in exactly one place.
 *
 * `@solidjs/babel-plugin` ships no type declarations (2.0.4), so the plugin is
 * resolved to its absolute entry path once and handed to Babel as a string;
 * Babel's own loader never touches TS resolution.
 */
import { transformAsync } from "@babel/core";

export type GenerateMode = "dom" | "ssr";

export type CompileSolidOptions = {
	generate: GenerateMode;
	hydratable: boolean;
	dev: boolean;
};

const solidPluginPath = Bun.resolveSync("@solidjs/babel-plugin", import.meta.dir);

export async function compileSolid(source: string, filename: string, options: CompileSolidOptions): Promise<string> {
	const result = await transformAsync(source, {
		filename,
		babelrc: false,
		configFile: false,
		plugins: [
			[
				solidPluginPath,
				{
					moduleName: "@solidjs/web",
					generate: options.generate,
					hydratable: options.hydratable,
					dev: options.dev,
				},
			],
		],
		presets: [["@babel/preset-typescript", { onlyRemoveTypeImports: true }]],
	});
	// Babel ignores no files here (no requireImportSource), so a null result is
	// unexpected; callers fail loudly downstream on empty output.
	return result?.code ?? "";
}
