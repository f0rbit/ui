import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { z } from "astro/zod";
import { checkPages, readPage, runCheck } from "../scripts/site-content";

type Parts = { header?: string; main?: string; footer?: string };

const page = ({ header = "", main = "<h1>Corpus</h1>", footer = "" }: Parts): string =>
	`<!doctype html><html><head><title>t</title></head><body><header>${header}</header><main>${main}</main><footer>${footer}</footer></body></html>`;

const title = { item: "title", status: "kept", was: ["Corpus"] };
const released = (main: string, footer: string): Parts => ({ main: `<h1>Corpus</h1><p>${main}</p>`, footer });

const check = (before: Parts, after: Parts, rows: readonly object[] = [], site = "corpus"): string =>
	checkPages({ site, before: page(before), after: page(after), rows: [title, ...rows] }).join("\n");

const texts = (main: string): readonly string[] => readPage(page({ main }), "corpus").blocks.map((block) => block.text);

describe("row files", () => {
	const data = join(import.meta.dir, "../scripts/site-content");
	const rowsSchema = z.array(z.looseObject({ item: z.string() }));
	const load = async (name: string) => rowsSchema.parse(await Bun.file(join(data, `${name}.json`)).json());
	/** Failures that are the rows' own fault; the rest depend on the new page. */
	const faults = /unclaimed|old page has no|claimed by both|duplicate row|invalid|matches nothing/;

	test.each([
		["corpus", 23],
		["forge", 25],
		["runbook", 23],
		["ui", 30],
	] as const)("%s has the inventory's rows and claims the whole live page", async (site, inventory) => {
		const baseline = await Bun.file(join(data, `baseline/${site}.html`)).text();
		const rows = await load(site);
		const failures = checkPages({ site, before: baseline, after: baseline, rows, common: await load("common") });
		expect(failures.filter((failure) => faults.test(failure))).toEqual([]);
		expect(rows.filter((row) => !/^(Header|Layout) · /.test(row.item))).toHaveLength(inventory);
	});
});

describe("readPage", () => {
	test("normalises whitespace, quotes and entities", () => {
		expect(texts("<p>  It\u2019s\n\t&ldquo;here&rdquo;&nbsp;&amp; &#x3C;there&#62;  </p>")).toEqual([
			`It's "here" & <there>`,
		]);
	});

	test("joins highlighted spans, and keeps one block for each code sample", () => {
		const shiki = `<pre><code><span class="line"><span>const</span><span> a</span></span>\n<span class="line"><span>a</span><span>()</span></span></code></pre>`;
		const expressive = `<pre><code><div class="ec-line"><div class="code"><span>const</span><span> a</span></div></div><div class="ec-line"><div class="code"><span>a</span><span>()</span></div></div></code></pre>`;
		expect(texts(shiki)).toEqual(["const a a()"]);
		expect(texts(expressive)).toEqual(["const a a()"]);
	});

	test("ignores script, style, hidden, screen-reader and closed text", () => {
		const hidden = [
			"<script>script()</script>",
			"<style>.a{}</style>",
			"<p hidden>hidden</p>",
			`<p aria-hidden="true">aria</p>`,
			`<span class="x sr-only">reader</span>`,
			`<p style="display: none">none</p>`,
			"<template><p>template</p></template>",
			"<dialog><p>dialog</p></dialog>",
			"<svg><title>icon</title><path d='M0' /></svg>",
			"<details><summary>More</summary><p>inside</p>loose</details>",
			"<p>shown<br>after</p>",
		].join("");
		expect(texts(hidden)).toEqual(["More", "shown after"]);
		expect(texts("<details open><summary>More</summary><p>inside</p></details>")).toEqual(["More", "inside"]);
	});

	test("a hidden icon's shapes do not split the text around it", () => {
		const svg = `<svg aria-hidden="true"><path d="M5 12h14"></path><circle r="1"></circle></svg>`;
		expect(texts(`<p><a href="/x">@f0rbit/forge ${svg}GitHub</a></p>`)).toEqual(["@f0rbit/forge GitHub"]);
		expect(texts(`<a href="/x"><span>Play <span aria-hidden="true">${svg}</span></span></a>`)).toEqual(["Play"]);
	});

	test("reads placeholders, and skips text with no letters or digits", () => {
		expect(texts(`<p>·</p><input placeholder="Search users"><p>→</p>`)).toEqual(["Search users"]);
	});

	test("reads a glyph and the icon that replaced it the same", () => {
		const icon = `<span aria-hidden="true">&nbsp;&#x2060;<svg></svg>&#x2060;</span>`;
		expect(texts("<p>devpad.tools →</p><p>&rarr; Next ▶ ⌘K ✓</p>")).toEqual(["devpad.tools", "Next K"]);
		expect(texts(`<p>devpad.tools${icon}</p>`)).toEqual(["devpad.tools"]);
	});

	test("separates header, main and footer, wherever the footer sits", () => {
		const read = readPage(
			page({
				header: `<a href="/corpus/">Home</a>`,
				main: "<header>In main</header><footer>Pager</footer>",
				footer: "MIT",
			}),
			"corpus",
		);
		expect(read.blocks.map((block) => `${block.region}:${block.text}`)).toEqual([
			"header:Home",
			"main:In main",
			"footer:Pager",
			"footer:MIT",
		]);
		expect(read.links).toEqual([{ region: "header", url: "https://f0rbit.github.io/corpus" }]);
	});

	test("resolves links against the site's base", () => {
		const read = readPage(
			page({
				main: `<a href="a/">1</a><a href="/corpus/a">2</a><a href="https://f0rbit.github.io/corpus/a/index.html">3</a><a href="#x">4</a><a hidden href="/no">5</a>`,
			}),
			"corpus",
		);
		expect(read.links.map((link) => link.url)).toEqual([
			"https://f0rbit.github.io/corpus/a",
			"https://f0rbit.github.io/corpus/a",
			"https://f0rbit.github.io/corpus/a",
			"https://f0rbit.github.io/corpus#x",
		]);
	});
});

describe("checkPages: cannot pass by accident", () => {
	test("no rows", () => {
		expect(checkPages({ site: "corpus", before: page({}), after: page({}), rows: [] }).join("\n")).toContain("no rows");
	});

	test.each(["", "<html><body><p>no landmarks</p></body></html>", page({ main: "<p hidden>x</p>" })])(
		"an empty page: %s",
		(empty) => {
			const sides = [
				{ before: empty, after: page({}), side: "old" },
				{ before: page({}), after: empty, side: "new" },
			];
			sides.forEach(({ before, after, side }) => {
				const failures = checkPages({ site: "corpus", before, after, rows: [title] });
				expect(failures.join("\n")).toContain(`${side} page has no text in <main>`);
			});
		},
	);

	test("a row matching nothing", () => {
		expect(check({}, {}, [{ item: "gone", status: "removed", reason: "r", was: ["Nope"] }])).toContain(
			`row "gone": old page has no text "Nope"`,
		);
		expect(check({}, {}, [{ item: "drop", status: "removed", reason: "r", dropped: ["/corpus/x"] }])).toContain(
			`row "drop": old page has no link "/corpus/x"`,
		);
		expect(check({}, {}, [{ item: "idle", status: "kept", links: ["/corpus/"] }])).toContain(
			`row "idle": matches nothing`,
		);
	});

	test("a duplicate row or claim", () => {
		expect(check({}, {}, [title])).toContain(`row "title": duplicate row`);
		expect(check({}, {}, [{ ...title, item: "again" }])).toContain(`claimed by both "title" and "again"`);
	});

	test.each([
		[{ item: "x", status: "merged", was: ["Corpus"], now: ["Corpus"] }, "needs a reason"],
		[{ item: "x", status: "removed", was: ["Corpus"] }, "needs a reason"],
		[{ item: "x", status: "corrected", reason: "r", was: ["Corpus"] }, "needs now"],
		[{ item: "x", status: "removed", reason: "r", now: ["Corpus"] }, "cannot have now or links"],
		[{ item: "x", status: "kept", was: ["Corpus"], now: ["Other"] }, "cannot have now or dropped"],
		[{ item: "x", status: "added", reason: "r" }, "needs now or links"],
		[{ item: "x", status: "added", reason: "r", was: ["Corpus"], now: ["a"] }, "cannot have was or dropped"],
		[{ item: "x", status: "kept", wsa: ["Corpus"] }, "wsa"],
		[{ item: "x", status: "merged", reason: "r", was: ["Corpus"], now: ["·"] }, "letter or digit"],
		[{ item: "x", status: "shuffled" }, "status"],
	])("an invalid row: %o", (row, message) => {
		const failures = checkPages({ site: "corpus", before: page({}), after: page({}), rows: [row] });
		expect(failures.join("\n")).toContain(message);
	});
});

describe("checkPages: claims", () => {
	test("an old paragraph no row covers, with the nearest new text", () => {
		const output = check(
			{ main: "<h1>Corpus</h1><p>Four storage backends here</p>" },
			{ main: "<h1>Corpus</h1><p>Four storage choices here</p>" },
		);
		expect(output).toBe(
			`corpus: unclaimed main text "Four storage backends here"\n  nearest new text (main): "Four storage choices here"`,
		);
	});

	test("an old link no row covers, even when the new page keeps it", () => {
		const parts = { main: `<h1>Corpus</h1><a href="/corpus/a/">Corpus</a>` };
		expect(check(parts, parts)).toContain("unclaimed main link https://f0rbit.github.io/corpus/a");
	});

	test("a kept row passes when text and link stay in their region", () => {
		const parts = { main: `<h1>Corpus</h1><p><a href="/corpus/a/">Guide</a></p>` };
		expect(check(parts, parts, [{ item: "g", status: "kept", was: ["Guide"], links: ["/corpus/a/"] }])).toBe("");
	});

	test("a missing row text", () => {
		const row = { item: "stat", status: "merged", reason: "r", was: ["4 backends"], now: ["Memory", "File"] };
		const output = check(
			{ main: "<h1>Corpus</h1><p>4 backends</p>" },
			{ main: "<h1>Corpus</h1><p>Memory and Profile</p>" },
			[row],
		);
		expect(output).toContain(`row "stat": new page is missing "File" in main`);
		expect(output).not.toContain(`"Memory" in`);
	});

	test("text that only CSS keeps apart is found, but not part of a word", () => {
		const after = { main: `<h1>Corpus</h1><a href="/corpus/"><b>Getting started</b><span>Set up…</span></a>` };
		const row = { item: "next", status: "added", reason: "r", now: ["Getting started", "Set up..."] };
		expect(check({}, after, [row])).toBe("");
		expect(check({}, after, [{ ...row, now: ["Get"] }])).toContain(`missing "Get"`);
	});

	test("year, version and count change without making a row stale", () => {
		const rows = [
			{ item: "foot", status: "kept", was: ["MIT · {year}"] },
			{ item: "hero", status: "merged", reason: "r", was: ["v{version}"], now: ["{count} components v{version}"] },
		];
		const before = { main: "<h1>Corpus</h1><p>v1.4.2</p>", footer: "MIT · 2026" };
		expect(check(before, released("81 components v1.5.0", "MIT · 2027"), rows)).toBe("");
		const output = check(before, released("81 components", "MIT"), rows);
		expect(output).toContain(`missing "{count} components v{version}"`);
		expect(output).toContain(`missing "MIT · 2026" in footer`);
	});

	test("a missing link", () => {
		const row = { item: "cfg", status: "added", reason: "r", links: ["/corpus/cli/"] };
		expect(check({}, {}, [row])).toContain(`row "cfg": new page is missing the link /corpus/cli/`);
		expect(check({}, { main: `<h1>Corpus</h1><a href="/corpus/cli">c</a>` }, [row])).toBe("");
	});

	test("a removed footer link, although the header still has it", () => {
		const link = `<a href="https://github.com/f0rbit/corpus">GitHub</a>`;
		const row = { item: "gh", status: "kept", was: ["GitHub"], links: ["https://github.com/f0rbit/corpus"] };
		const output = check({ header: link, footer: link }, { header: link, footer: "<p>GitHub</p>" }, [row]);
		expect(output).toBe(
			`corpus: row "gh": new page is missing the link https://github.com/f0rbit/corpus in footer\n  nearest new link (header): https://github.com/f0rbit/corpus`,
		);
	});

	test("text moved into a closed details", () => {
		const row = { item: "why", status: "kept", was: ["Why it exists"] };
		const output = check(
			{ main: "<h1>Corpus</h1><p>Why it exists</p>" },
			{ main: "<h1>Corpus</h1><details><summary>Why</summary><p>Why it exists</p></details>" },
			[row],
		);
		expect(output).toContain(`row "why": new page is missing "Why it exists" in main`);
	});

	test("a moved row says where the text went", () => {
		const before = { main: "<h1>Corpus</h1><span>MIT</span>" };
		const after = { footer: "MIT License" };
		const row = { item: "mit", status: "moved", reason: "r", was: ["MIT"], now: ["MIT"] };
		expect(check(before, after, [row])).toContain(`missing "MIT" in main`);
		expect(check(before, after, [{ ...row, in: ["footer"] }])).toBe("");
		expect(check(before, { footer: "MIT" }, [{ ...row, now: undefined, in: ["footer"] }])).toBe("");
	});

	test("a removed row and a dropped link account for old content", () => {
		const before = { main: `<h1>Corpus</h1><p><a href="/corpus/old/">Stats</a></p>` };
		const row = { item: "stats", status: "removed", reason: "r", was: ["Stats"], dropped: ["/corpus/old/"] };
		expect(check(before, {}, [row])).toBe("");
	});

	test("echo needs no rows, and everything must survive word for word", () => {
		const parts = { main: `<h1>Echo</h1><a href="/echo/play/">Play</a>` };
		const compare = (after: Parts) =>
			checkPages({ site: "echo", before: page(parts), after: page(after), rows: [] }).join("\n");
		expect(compare(parts)).toBe("");
		expect(compare({ main: "<h1>Echo</h1><p>Play now</p>" })).toContain(`echo: missing main text "Play"`);
		expect(compare({ main: "<h1>Echo</h1><p>Play now</p>" })).toContain("echo: missing main link");
	});
});

describe("runCheck", () => {
	const temps: string[] = [];

	const files = async (contents: Readonly<Record<string, string>>): Promise<string> => {
		const dir = await mkdtemp(join(tmpdir(), "site-content-"));
		temps.push(dir);
		await Promise.all(
			Object.entries(contents).map(async ([path, text]) => {
				await mkdir(dirname(join(dir, path)), { recursive: true });
				await writeFile(join(dir, path), text);
			}),
		);
		return dir;
	};

	afterAll(() => Promise.all(temps.map((dir) => rm(dir, { recursive: true, force: true }))));

	const rows = JSON.stringify([title]);
	const header = JSON.stringify([{ item: "search", status: "kept", was: ["Search", "Cancel"] }]);
	const html = page({ header: "<button>Search</button>" });

	test("reads a dist directory or a file, with the site's rows and the common ones", async () => {
		const dir = await files({ "dist/index.html": html, "data/corpus.json": rows, "data/common.json": header });
		const result = await runCheck(
			[join(dir, "dist"), join(dir, "dist/index.html"), "--site", "corpus"],
			join(dir, "data"),
		);
		expect(result).toEqual({ code: 0, lines: ["corpus: ok (2 rows, 2 old text blocks, 0 old links)"] });
	});

	test.each([
		["a missing page", ["nope", "dist"], {}, "cannot read"],
		["a missing row file", ["dist", "dist"], { "data/common.json": header }, "corpus.json"],
		["a missing common file", ["dist", "dist"], { "data/corpus.json": rows }, "common.json"],
		["an empty row file", ["dist", "dist"], { "data/corpus.json": "[]", "data/common.json": header }, "no rows"],
		["bad JSON", ["dist", "dist"], { "data/corpus.json": "{", "data/common.json": header }, "corpus.json"],
	] as const)("fails on %s", async (_name, paths, data, message) => {
		const dir = await files({ "dist/index.html": html, ...data });
		const result = await runCheck([...paths.map((path) => join(dir, path)), "--site", "corpus"], join(dir, "data"));
		expect(result.code).toBe(1);
		expect(result.lines.join("\n")).toContain(message);
	});

	test.each([[[]], [["a", "b"]], [["a", "--site", "corpus"]], [["a", "b", "--site", "nope"]]])(
		"rejects the arguments %p",
		async (args) => {
			const result = await runCheck(args, tmpdir());
			expect(result.code).toBe(1);
			expect(result.lines.join("\n")).toContain("usage:");
		},
	);
});
