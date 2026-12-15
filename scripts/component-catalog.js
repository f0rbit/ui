/**
 * The component catalog: every module `src/index.tsx` re-exports from `./components/*`,
 * with its value exports and the description from its docs page frontmatter.
 *
 * `src/index.tsx` is the only source. llms.txt, llms-full.txt and the README component
 * list are all rendered from this, so none of them can list a component that isn't
 * exported (or miss one that is). `bun scripts/generate-llm-docs.js --check` fails on drift.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const componentsDir = join(rootDir, "src/components");
const componentDocsDir = join(rootDir, "docs/src/content/docs/components");

/** Helper-only modules documented on their component's page. Calendar has no page of its
    own: it and the calendar-date helpers are documented on date-picker.mdx. */
const MERGE_INTO = { "mini-chart-scale": "mini-chart", "calendar-date": "date-picker", calendar: "date-picker" };

const isComponentName = (name) => /^[A-Z]/.test(name);

/** Value (non-type) exports per `./components/<module>` re-export in src/index.tsx, in order. */
export function indexExports() {
	const source = readFileSync(join(rootDir, "src/index.tsx"), "utf-8");
	const statement = /export\s*\{([^}]*)\}\s*from\s*"\.\/components\/([\w-]+)"/g;
	return [...source.matchAll(statement)].map((match) => ({
		module: match[2],
		values: match[1]
			.split(",")
			.map((part) => part.trim())
			.filter((part) => part.length > 0 && !part.startsWith("type ")),
	}));
}

/** Every exported component name (PascalCase value export), in index order. */
export function exportedComponents() {
	return indexExports().flatMap((entry) => entry.values.filter(isComponentName));
}

function docsFor(module) {
	const path = join(componentDocsDir, `${module}.mdx`);
	if (!existsSync(path)) return { description: "", examples: [] };
	const content = readFileSync(path, "utf-8");
	const description = /^description:\s*(.+)$/m.exec(content)?.[1]?.trim() ?? "";
	const examples = [...content.matchAll(/```tsx\n([\s\S]*?)```/g)].map((match) => match[1].trim());
	return { description, examples };
}

/** One entry per documented module: `{ module, sources, components, exports, description, examples }`. */
export function componentCatalog() {
	const entries = new Map();
	for (const { module, values } of indexExports()) {
		const target = MERGE_INTO[module] ?? module;
		const entry = entries.get(target) ?? { module: target, sources: [], components: [], exports: [] };
		entry.sources.push(`${module}.${existsSync(join(componentsDir, `${module}.tsx`)) ? "tsx" : "ts"}`);
		entry.components.push(...values.filter(isComponentName));
		entry.exports.push(...values);
		entries.set(target, entry);
	}
	return [...entries.values()].map((entry) => ({ ...entry, ...docsFor(entry.module) }));
}

export const sourceOf = (file) => readFileSync(join(componentsDir, file), "utf-8");
