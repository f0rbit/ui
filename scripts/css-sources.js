// Run with bun (not node): it imports the TypeScript token source directly.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tokens, renderTokensCss } from "../src/styles/tokens.ts";

const scriptDir = dirname(fileURLToPath(import.meta.url));
export const stylesDir = join(scriptDir, "../src/styles");
export const componentStylesDir = join(stylesDir, "components");

const indent = (css) =>
	css
		.split("\n")
		.map((line) => (line.trim() === "" ? "" : `\t${line}`))
		.join("\n");

// `_base.css` first, then every component file alphabetically — deterministic,
// and each component owns exactly one file.
export function componentFiles() {
	const files = readdirSync(componentStylesDir).filter((f) => f.endsWith(".css") && f !== "_base.css");
	return ["_base.css", ...files.toSorted()];
}

export const buildTokensCss = () => renderTokensCss();

export const buildTokensJson = () => `${JSON.stringify(tokens, null, "\t")}\n`;

// Every stylesheet in llms-full / docs order: [name, css].
export function allCssSources() {
	return [
		["tokens.css", buildTokensCss()],
		["reset.css", readFileSync(join(stylesDir, "reset.css"), "utf-8")],
		["utilities.css", readFileSync(join(stylesDir, "utilities.css"), "utf-8")],
		["components.css", buildComponentsCss()],
	];
}

export function buildComponentsCss() {
	const body = componentFiles()
		.map((file) => {
			const name = file.replace(/\.css$/, "");
			const content = readFileSync(join(componentStylesDir, file), "utf-8").trimEnd();
			return `/* ${name} */\n${content}`;
		})
		.join("\n\n");
	return `@layer components {\n${indent(body)}\n}\n`;
}
