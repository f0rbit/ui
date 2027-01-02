import { describe, expect, test } from "bun:test";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { check_glyphs, type GlyphOptions } from "./check-glyphs";

const site = async (files: Record<string, string>, allow?: GlyphOptions["allow"]) => {
	const dir = await mkdtemp(join(tmpdir(), "glyphs-"));
	await Promise.all(Object.entries(files).map(([name, text]) => writeFile(join(dir, name), text)));
	const report = await check_glyphs({ dir, allow });
	return report.findings.map((found) => `${found.file.slice(dir.length + 1)}:${String(found.line)} ${found.glyph}`);
};

describe("check_glyphs", () => {
	test("finds glyphs and entities in built HTML text and spoken attributes", async () => {
		const html = '<p>Go →</p>\n<a aria-label="✕">x</a>\n<span>&rarr; &#x2713; 📝</span>';
		expect(await site({ "a.html": html })).toEqual([
			"a.html:1 →",
			"a.html:2 ✕",
			"a.html:3 →",
			"a.html:3 ✓",
			"a.html:3 📝",
		]);
	});

	test("allows code, scripts, styles and comments in HTML", async () => {
		const html = "<pre>→\n</pre><code>⌘</code><script>'→'</script><style>/*→*/</style><!-- → --><p>ok · … —</p>";
		expect(await site({ "a.html": html })).toEqual([]);
	});

	test("tells multiplication from a close glyph", async () => {
		expect(await site({ "a.html": "<p>16×16, 240 × 200, 10× and 2 × n</p>\n<p>the header ×, then</p>" })).toEqual([
			"a.html:2 ×",
		]);
	});

	test("reads sources without their comments and fences", async () => {
		const files = {
			"a.tsx": "// a → b\n/** c → d */\nconst url = 'https://x.test'; const a = <b>↑</b>; {/* → */}",
			"b.mdx": "```ts\n// →\n```\nA → B\n{/* → */}<!-- → -->",
			"c.css": '/* → */\na::after { content: "↗"; }',
			"d.test.tsx": "const a = '→';",
		};
		expect((await site(files)).toSorted()).toEqual(["a.tsx:3 ↑", "b.mdx:4 →", "c.css:2 ↗"]);
	});

	test("judges a built site by its pages, not its bundles", async () => {
		const files = { "index.html": "<p>ok</p>", "chunk.js": "const a = '→';", "a.css": 'i::after { content: "→"; }' };
		expect(await site(files)).toEqual([]);
	});

	test("allow permits a glyph, everywhere or in one file", async () => {
		const files = { "a.html": "<p>→ ↑</p>", "b.html": "<p>→ ↑</p>" };
		expect(await site(files, [{ glyph: "→" }, { glyph: "↑", file: "a.html" }])).toEqual(["b.html:1 ↑"]);
	});

	test("this repo's library and docs sources have none", async () => {
		const roots = ["../../src", "../../docs/src"].map((dir) => resolve(import.meta.dirname, dir));
		const reports = await Promise.all(roots.map((dir) => check_glyphs({ dir })));
		const found = reports.flatMap((report) => report.findings);
		expect(found.map((one) => `${one.file}:${String(one.line)} ${one.glyph}`)).toEqual([]);
	});
});
