/**
 * `@f0rbit/ui/starlight/check-glyphs`. May break in minor releases until Starlight reaches 1.0.
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export type GlyphOptions = {
	/** A site's built output (the reliable form), or a source directory. */
	dir: string;
	/** Glyphs to accept, everywhere or only in paths containing `file`. */
	allow?: readonly { glyph: string; file?: string }[] | undefined;
};

export type GlyphFinding = { file: string; line: number; glyph: string; text: string };

export type GlyphReport = { files: number; findings: readonly GlyphFinding[] };

// Arrows, technical keys, shapes, symbols, dingbats, emoji and the angle and midline marks used as
// icons. `×` counts only where it isn't multiplication.
const glyphs =
	/[\u2039\u203A\u203C\u2049\u2139\u2190-\u21FF\u22EE\u22EF\u2300-\u23FF\u25A0-\u27BF\u27F0-\u27FF\u2900-\u297F\u2B00-\u2BFF\u{1F000}-\u{1FAFF}]|(?<![\d)}\]]\s?)\u00D7(?!\s?\d)/gu;

const named: Readonly<Partial<Record<string, string>>> = {
	larr: "\u2190",
	uarr: "\u2191",
	rarr: "\u2192",
	darr: "\u2193",
	harr: "\u2194",
	crarr: "\u21B5",
	check: "\u2713",
	cross: "\u2717",
	times: "\u00D7",
	lsaquo: "\u2039",
	rsaquo: "\u203A",
};

const decode = (text: string): string =>
	text.replace(/&(?:#(\d+)|#[xX]([\da-fA-F]+)|([a-z]+));/g, (all, decimal, hex, name) => {
		if (typeof name === "string") return named[name] ?? all;
		const code = typeof decimal === "string" ? Number(decimal) : Number.parseInt(String(hex), 16);
		return code > 0x10_ffff ? all : String.fromCodePoint(code);
	});

/** Removes `pattern` but keeps its line breaks, so that later line numbers hold. */
const blank = (text: string, pattern: RegExp): string => text.replace(pattern, (match) => match.replace(/[^\n]/g, " "));

const blockComments = /\/\*[\s\S]*?\*\//g;
const htmlComments = /<!--[\s\S]*?-->/g;
const lineComments = /(?<=^|[\s;{}(,])\/\/.*$/gm;
const fences = /^[ \t]*(`{3,}|~{3,})[\s\S]*?^[ \t]*\1[ \t]*$/gm;

const spoken = /\s(?:alt|title|aria-label|placeholder)=(?:"([^"]*)"|'([^']*)')/g;

/** A built page's text and spoken attributes, each on the line it came from. */
const htmlText = (html: string): string => {
	const rendered = [htmlComments, /<(pre|code|script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi].reduce(blank, html);
	return rendered.replace(/<[^<>"']*(?:(?:"[^"]*"|'[^']*')[^<>"']*)*>/g, (tag) => {
		const words = [...tag.matchAll(spoken)].map((found) => found.slice(1).join("")).join(" ");
		return ` ${words}${"\n".repeat(tag.split("\n").length - 1)}`;
	});
};

const without =
	(...patterns: readonly RegExp[]) =>
	(text: string): string =>
		patterns.reduce(blank, text);

const script = without(blockComments, htmlComments, lineComments);

const readers: Readonly<Partial<Record<string, (text: string) => string>>> = {
	html: htmlText,
	md: without(fences, blockComments, htmlComments),
	mdx: without(fences, blockComments, htmlComments),
	css: without(blockComments),
	ts: script,
	tsx: script,
	js: script,
	astro: script,
};

const readerFor = (file: string) => readers[file.slice(file.lastIndexOf(".") + 1)];

const scan = (file: string, text: string): readonly GlyphFinding[] =>
	decode(text)
		.split("\n")
		.flatMap((line, index) =>
			[...line.matchAll(glyphs)].map((found) => ({
				file,
				line: index + 1,
				glyph: found[0],
				text: line.trim().slice(0, 120),
			})),
		);

/** A directory with pages in it is a build: its scripts and styles are bundles, third parties' too. */
const pagesOnly = (entries: readonly string[]): readonly string[] => {
	const pages = entries.filter((entry) => entry.endsWith(".html"));
	return pages.length > 0 ? pages : entries;
};

const listFiles = (dir: string): Promise<readonly string[]> =>
	readdir(dir, { recursive: true }).then(
		(entries) =>
			pagesOnly(
				entries.filter((entry) => readerFor(entry) && !/(?:^|[\\/])node_modules[\\/]|\.test\.[jt]sx?$/.test(entry)),
			)
				.map((entry) => join(dir, entry))
				.toSorted(),
		() => [],
	);

/** Finds characters drawn as icons where a reader would see them: outside code and comments. */
const checkGlyphs = async ({ dir, allow = [] }: GlyphOptions): Promise<GlyphReport> => {
	const files = await listFiles(dir);
	const scanned = await Promise.all(
		files.map(async (file) => {
			const read = readerFor(file) ?? ((text: string) => text);
			return scan(file, read(await readFile(file, "utf8")));
		}),
	);
	const allowed = (found: GlyphFinding) =>
		allow.some((rule) => rule.glyph === found.glyph && found.file.includes(rule.file ?? ""));
	const nothing = [{ file: dir, line: 0, glyph: "", text: "no files found: nothing was checked" }];
	return {
		files: files.length,
		findings: files.length === 0 ? nothing : scanned.flat().filter((found) => !allowed(found)),
	};
};

export { checkGlyphs as check_glyphs };
