/**
 * Every `var(--x)` the docs, llms*.txt and README hand to readers must be a real custom property:
 * - a design token from `src/styles/tokens.ts`;
 * - a property the library or docs declare: in CSS (`--x:`), a style object (`"--x":`) or `setProperty("--x"`;
 * - an override hook the library CSS reads with a fallback (`var(--grid-min, 250px)`);
 * - one declared in the same file (an example that defines its own `--my-color`).
 * Starlight (`--sl-*`) and Expressive Code (`--ec-*`) own their namespaces.
 * Removed 0.1 names (`--color-success`, `--text-secondary`, …) fail.
 */
import { describe, expect, test } from "bun:test";
import { Glob } from "bun";
import { join, relative } from "node:path";
import { tokens } from "../src/styles/tokens";

const root = join(import.meta.dir, "..");
const THIRD_PARTY = /^--(sl|ec)-/;

const files = (pattern: string, cwd = root): string[] =>
	[...new Glob(pattern).scanSync({ cwd, absolute: true })].filter((path) => !path.includes("node_modules"));

const names = (text: string, pattern: RegExp): string[] => [...text.matchAll(pattern)].map((m) => m.at(1) ?? "");
const declared = (text: string): string[] => [
	...names(text, /(--[\w-]+)["']?\s*:(?!:)/g),
	...names(text, /setProperty\(\s*["'](--[\w-]+)/g),
];
const hooks = (text: string): string[] => names(text, /var\(\s*(--[\w-]+)\s*,/g);
// A trailing "-" is a template literal (`var(--chart-${n})`), not a name.
const used = (text: string): string[] => names(text, /var\(\s*(--[\w-]*\w)(?![\w$-])/g);

const read = (path: string) => Bun.file(path).text();

async function knownProperties(): Promise<Set<string>> {
	const library = await Promise.all(files("src/{styles,components}/**/*.{css,tsx}").map(read));
	const docs = await Promise.all(files("docs/src/{styles,components}/**/*.{css,astro,tsx}").map(read));
	const libraryCss = await Promise.all(files("src/styles/**/*.css").map(read));
	return new Set([
		...Object.keys(tokens.light),
		...[...library, ...docs].flatMap(declared),
		...libraryCss.flatMap(hooks),
	]);
}

describe("docs only reference real custom properties", () => {
	test("docs/src, llms*.txt and README.md", async () => {
		const known = await knownProperties();
		const scanned = [
			...files("docs/src/**/*.{md,mdx,ts,tsx,astro,css}"),
			...files("docs/public/llms*.txt"),
			join(root, "README.md"),
		];
		expect(scanned.length).toBeGreaterThan(50);

		const unknown = (
			await Promise.all(
				scanned.map(async (path) => {
					const text = await read(path);
					const local = new Set(declared(text));
					return [...new Set(used(text))]
						.filter((name) => !known.has(name) && !local.has(name) && !THIRD_PARTY.test(name))
						.map((name) => `${relative(root, path)}: ${name}`);
				}),
			)
		).flat();
		expect(unknown).toEqual([]);
	});

	test("a removed 0.1 token is caught", () => {
		const text = 'style={{ color: "var(--color-success)" }}';
		expect(used(text)).toEqual(["--color-success"]);
		expect(Object.keys(tokens.light)).not.toContain("--color-success");
	});
});
