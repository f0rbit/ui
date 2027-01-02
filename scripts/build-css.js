import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { stylesDir, allCssSources, buildTokensJson } from "./css-sources.js";
import { iconMasks } from "./icon-masks.ts";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const distDir = join(scriptDir, "../dist");

mkdirSync(distDir, { recursive: true });

// [output file, css] — tokens.css is rendered from tokens.ts, components.css is
// concatenated from src/styles/components/*.css. Order is the combined styles.css order.
const layered = allCssSources();

// CSS files to copy but not include in combined bundle
const standaloneCssFiles = ["starlight.css", "prose.css", "docs-kit.css"];

for (const [file, css] of layered) {
	writeFileSync(join(distDir, file), css);
	console.log(`✓ ${file}`);
}

// Create combined styles.css with layer order declaration
const layerOrder = "@layer reset, tokens, components, utilities;\n\n";
const combined = layered.map(([file, css]) => `/* ===== ${file} ===== */\n\n${css}`).join("\n\n");

writeFileSync(join(distDir, "styles.css"), layerOrder + combined);
console.log("✓ styles.css (combined)");

for (const file of standaloneCssFiles) {
	const source = readFileSync(join(stylesDir, file), "utf-8");
	const content = file === "docs-kit.css" ? `${source}\n${iconMasks(source)}` : source;
	writeFileSync(join(distDir, file), content);
	console.log(`✓ ${file} (standalone)`);
}

writeFileSync(join(distDir, "tokens.json"), buildTokensJson());
console.log("✓ tokens.json");

console.log("\nCSS build complete!");
