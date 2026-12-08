/**
 * `bun test` preload (see bunfig.toml): a happy-dom global DOM, Solid's browser
 * build, and Solid's JSX compiler for .tsx files.
 *
 * - DOM: `@happy-dom/global-registrator` installs window/document as globals.
 * - Solid resolution: bun resolves `solid-js` with the `node` condition, which is
 *   the SSR build — `render()` there is a no-op. Bare `solid-js[/web|/store]`
 *   imports are pinned to the browser development build instead.
 * - JSX: bun's built-in transform emits React-style `jsx()` calls; Solid needs
 *   `babel-preset-solid` (dom-expressions), so .tsx files under src/ and test/
 *   go through babel.
 */
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { transformAsync } from "@babel/core";
import { plugin } from "bun";
import { dirname, join } from "node:path";

GlobalRegistrator.register();

const solidRoot = dirname(Bun.resolveSync("solid-js/package.json", import.meta.dir));
const solidServerBuild = /\/solid-js\/((?:web|store)\/)?dist\/server\.js$/;

plugin({
	name: "solid-test",
	setup(build) {
		build.onLoad({ filter: solidServerBuild }, (args) => {
			const subpath = solidServerBuild.exec(args.path)?.[1] ?? "";
			return { contents: `export * from ${JSON.stringify(join(solidRoot, subpath, "dist/dev.js"))};`, loader: "js" };
		});
		build.onLoad({ filter: /\/(src|test)\/.*\.tsx$/ }, async (args) => {
			const source = await Bun.file(args.path).text();
			const result = await transformAsync(source, {
				filename: args.path,
				babelrc: false,
				configFile: false,
				presets: [
					["babel-preset-solid", { generate: "dom", hydratable: false }],
					["@babel/preset-typescript", { onlyRemoveTypeImports: true }],
				],
			});
			return { contents: result?.code ?? "", loader: "js" };
		});
	},
});
