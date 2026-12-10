import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { allCssSources, stylesDir } from "./css-sources.js";
import { componentCatalog, sourceOf } from "./component-catalog.js";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const rootDir = join(scriptDir, "..");
const docsDir = join(rootDir, "docs/src/content/docs");
const check = process.argv.includes("--check");

// Read package.json for metadata
const pkg = JSON.parse(readFileSync(join(rootDir, "package.json"), "utf-8"));

const catalog = componentCatalog();

// Generate llms.txt (concise version)
function generateLlmsTxt() {
	let output = `# ${pkg.name} v${pkg.version}

> ${pkg.description}

## Installation

\`\`\`bash
bun add ${pkg.name}
# or
npm install ${pkg.name}
\`\`\`

## Setup

\`\`\`tsx
// Import styles in your app entry
import "${pkg.name}/styles.css";

// Import components
import { Button, Card, Modal } from "${pkg.name}";
\`\`\`

## Components

`;

	for (const info of catalog) {
		output += `### ${info.module}\n`;
		if (info.description) {
			output += `${info.description}\n\n`;
		}
		output += `**Exports:** ${info.exports.join(", ")}\n\n`;

		if (info.examples.length > 0) {
			output += `**Examples:**\n\n`;
			for (const example of info.examples) {
				output += `\`\`\`tsx\n${example}\n\`\`\`\n\n`;
			}
		}
		output += `---\n\n`;
	}

	output += `## CSS Tokens

The library uses CSS custom properties for theming. Key tokens:

- \`--bg\`, \`--bg-alt\` - Background colors
- \`--fg\`, \`--fg-muted\`, \`--fg-subtle\`, \`--fg-faint\` - Text colors  
- \`--accent\`, \`--accent-fg\`, \`--primary-tint-hover\`, \`--primary-tint-active\` - Accent/primary colors
- \`--{success,error,warning,info,neutral}-{bg,fg,border}\` - Tone triplets (\`-fg\` is the text colour; never use \`-bg\` as text)
- \`--border\` - Border color
- \`--focus\`, \`--focus-ring\`, \`--scrim\`, \`--opacity-disabled\` - Interaction + overlays
- \`--code-bg\`, \`--code-fg\`, \`--code-border\` - Code surface
- \`--chart-1\` … \`--chart-6\` - Data-viz palette
- \`--z-base\`, \`--z-dropdown\`, \`--z-sticky\`, \`--z-overlay\`, \`--z-modal\`, \`--z-toast\`, \`--z-tooltip\` - Stacking
- \`--radius-sm\`, \`--radius\`, \`--radius-lg\`, \`--radius-full\` - Border radius
- \`--space-2xs\`, \`--space-xs\`, \`--space-sm\`, \`--space-ms\`, \`--space-md\`, \`--space-lg\`, \`--space-xl\` - Spacing
- \`--text-2xs\`, \`--text-xs\`, \`--text-sm\`, \`--text-base\`, \`--text-lg\`, \`--text-xl\` - Font sizes

The full list, resolved per theme, ships as \`${pkg.name}/tokens.json\` (\`{ light, dark }\`).

## Utility Classes

- \`.stack\`, \`.stack-sm\`, \`.stack-lg\` - Vertical flex layouts
- \`.row\`, \`.row-sm\`, \`.row-lg\` - Horizontal flex layouts  
- \`.grid\`, \`.grid-2\`, \`.grid-3\`, \`.grid-4\` - Grid layouts
- \`.text-primary\`, \`.text-muted\`, \`.text-subtle\`, \`.text-faint\` - Text colors
- \`.truncate\`, \`.sr-only\`, \`.hidden\` - Utilities

## Links

- Documentation: https://f0rbit.github.io/ui
- Repository: ${pkg.repository.url}
`;

	return output;
}

// Generate llms-full.txt (comprehensive version with all source)
function generateLlmsFullTxt() {
	let output = `# ${pkg.name} v${pkg.version} - Full Documentation

> ${pkg.description}

This document contains the complete source code and documentation for LLM consumption.

## Installation

\`\`\`bash
bun add ${pkg.name}
\`\`\`

## Setup

\`\`\`tsx
import "${pkg.name}/styles.css";
import { Button, Card, Modal } from "${pkg.name}";
\`\`\`

---

## Components

`;

	for (const info of catalog) {
		for (const file of info.sources) {
			output += `### ${file}

\`\`\`tsx
${sourceOf(file)}
\`\`\`

---

`;
		}
	}

	output += `## Styles

`;

	for (const [file, content] of allCssSources()) {
		output += `### ${file}

\`\`\`css
${content}
\`\`\`

---

`;
	}

	const proseCss = readFileSync(join(stylesDir, "prose.css"), "utf-8");
	output += `### prose.css (standalone — \`@f0rbit/ui/styles/prose\`)

\`\`\`css
${proseCss}
\`\`\`

---

`;

	return output;
}

// Generate docs page for LLM files
function generateDocsPage() {
	return `---
title: "LLM Documentation"
description: Machine-readable documentation for AI assistants
---

This library provides machine-readable documentation files for use with Large Language Models (LLMs) and AI coding assistants.

## Available Files

### llms.txt

A concise overview of the library including:
- Installation instructions
- Component list with exports
- CSS tokens reference
- Utility classes

**URL:** [\`/ui/llms.txt\`](/ui/llms.txt)

### llms-full.txt

Complete documentation including full source code for all components and styles. Use this when you need the AI to understand implementation details.

**URL:** [\`/ui/llms-full.txt\`](/ui/llms-full.txt)

## Usage with AI Assistants

You can provide these URLs to AI assistants to give them context about the library:

\`\`\`
Please read https://f0rbit.github.io/ui/llms.txt for documentation about @f0rbit/ui
\`\`\`

Or for full source access:

\`\`\`
Please read https://f0rbit.github.io/ui/llms-full.txt to understand the @f0rbit/ui component implementations
\`\`\`
`;
}

// README component list, between the markers
const README_START = "<!-- components:start (generated by scripts/generate-llm-docs.js) -->";
const README_END = "<!-- components:end -->";

function generateReadme(current) {
	const startAt = current.indexOf(README_START);
	const endAt = current.indexOf(README_END);
	if (startAt === -1 || endAt === -1) throw new Error("README.md is missing the components markers");
	const list = catalog
		.filter((info) => info.components.length > 0)
		.map((info) => {
			const names = info.components.map((name) => `\`${name}\``).join(", ");
			return info.description ? `- ${names}: ${info.description}` : `- ${names}`;
		})
		.join("\n");
	return `${current.slice(0, startAt)}${README_START}\n\n${list}\n\n${current.slice(endAt)}`;
}

const readmePath = join(rootDir, "README.md");
const outputs = [
	[join(rootDir, "docs/public/llms.txt"), generateLlmsTxt()],
	[join(rootDir, "docs/public/llms-full.txt"), generateLlmsFullTxt()],
	[join(docsDir, "llms.mdx"), generateDocsPage()],
	[readmePath, generateReadme(readFileSync(readmePath, "utf-8"))],
];

const missingDocs = catalog.filter((info) => info.components.length > 0 && !info.description);
if (missingDocs.length > 0) {
	console.error(`components without a docs page: ${missingDocs.map((info) => info.module).join(", ")}`);
	process.exit(1);
}

if (check) {
	const drifted = outputs.filter(([path, content]) => !existsSync(path) || readFileSync(path, "utf-8") !== content);
	if (drifted.length > 0) {
		console.error(
			`generated docs are stale, run \`bun run build:llm\`:\n${drifted.map(([path]) => `  ${path}`).join("\n")}`,
		);
		process.exit(1);
	}
	console.log(`✓ generated docs match src/index.tsx (${String(catalog.length)} modules)`);
} else {
	for (const [path, content] of outputs) {
		writeFileSync(path, content);
		console.log(`✓ ${path.slice(rootDir.length + 1)}`);
	}
	console.log("\nLLM docs generated!");
}
