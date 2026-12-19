import { describe, expect, test } from "bun:test";
import { collapseContext, diffLines, parseUnifiedDiff, type DiffLine } from "./diff-model";

const contextOf = (n: number, text = `c${String(n)}`): DiffLine => ({
	kind: "context",
	oldNumber: n,
	newNumber: n,
	text,
});
const removedOf = (n: number, text = `r${String(n)}`): DiffLine => ({ kind: "removed", oldNumber: n, text });
const addedOf = (n: number, text = `a${String(n)}`): DiffLine => ({ kind: "added", newNumber: n, text });

/** Rebuild the after text: drop the removed lines, join the rest in order. */
const afterTextOf = (lines: readonly DiffLine[]): string =>
	lines
		.filter((line) => line.kind !== "removed")
		.map((line) => line.text)
		.join("\n");

/** Rebuild the before text: drop the added lines, join the rest in order. */
const beforeTextOf = (lines: readonly DiffLine[]): string =>
	lines
		.filter((line) => line.kind !== "added")
		.map((line) => line.text)
		.join("\n");

const PATCH = [
	"diff --git a/pipeline.ts b/pipeline.ts",
	"index 8b63734..1e2f3a4 100644",
	"--- a/pipeline.ts",
	"+++ b/pipeline.ts",
	"@@ -4,7 +4,7 @@",
	'   package: "anthropic-search",',
	"   rollout: extendRollout(defaultGradual, {",
	"     stages: [",
	'-      { name: "onebox", traffic: 1, bake: "30m" },',
	'+      { name: "onebox", traffic: 1, bake: "1h" },',
	'       { name: "wave1", traffic: 10, bake: "1h" },',
	'       { name: "wave2", traffic: 50, bake: "2h" },',
	"     ],",
	"@@ -18,3 +18,3 @@",
	"   gates: {",
	'-    "onebox→wave1": { type: "auto", afterBake: true },',
	'+    "onebox→wave1": { type: "analysis", template: "default" },',
	'     "wave1→wave2": { type: "auto", afterBake: true },',
	"\\ No newline at end of file",
].join("\n");

describe("parseUnifiedDiff", () => {
	test("parses multiple hunks with correct line numbers", () => {
		expect(parseUnifiedDiff(PATCH)).toEqual([
			contextOf(4, '  package: "anthropic-search",'),
			contextOf(5, "  rollout: extendRollout(defaultGradual, {"),
			contextOf(6, "    stages: ["),
			removedOf(7, '      { name: "onebox", traffic: 1, bake: "30m" },'),
			addedOf(7, '      { name: "onebox", traffic: 1, bake: "1h" },'),
			contextOf(8, '      { name: "wave1", traffic: 10, bake: "1h" },'),
			contextOf(9, '      { name: "wave2", traffic: 50, bake: "2h" },'),
			contextOf(10, "    ],"),
			contextOf(18, "  gates: {"),
			removedOf(19, '    "onebox→wave1": { type: "auto", afterBake: true },'),
			addedOf(19, '    "onebox→wave1": { type: "analysis", template: "default" },'),
			contextOf(20, '    "wave1→wave2": { type: "auto", afterBake: true },'),
		]);
	});

	test("ignores the \\ No newline marker, handles CRLF and counts-omitted headers", () => {
		const crlf = ["@@ -1,2 +1,2 @@", "-old", "+new", " keep", "\\ No newline at end of file"].join("\r\n");
		expect(parseUnifiedDiff(crlf)).toEqual([removedOf(1, "old"), addedOf(1, "new"), contextOf(2, "keep")]);
		expect(parseUnifiedDiff("@@ -3 +3 @@\n-sole\n+sole")).toEqual([removedOf(3, "sole"), addedOf(3, "sole")]);
	});

	test("an empty or header-only patch yields no lines", () => {
		expect(parseUnifiedDiff("")).toEqual([]);
		expect(parseUnifiedDiff("--- a/f\n+++ b/f\n")).toEqual([]);
	});
});

describe("diffLines", () => {
	test("identical inputs are one context run", () => {
		const lines = diffLines("a\nb\nc", "a\nb\nc");
		expect(lines).toEqual([contextOf(1, "a"), contextOf(2, "b"), contextOf(3, "c")]);
	});

	test("empty before is one added run, empty after one removed run", () => {
		expect(diffLines("", "x")).toEqual([addedOf(1, "x")]);
		expect(diffLines("x", "")).toEqual([removedOf(1, "x")]);
		expect(diffLines("", "")).toEqual([]);
	});

	test("change regions emit the removed line directly before the added one", () => {
		const before = 'stage: "onebox"\ntraffic: 1\nnotify: "#deploys"';
		const afterText = 'stage: "onebox"\ntraffic: 2\nnotify: "#deploys"';
		const lines = diffLines(before, afterText);
		expect(lines).toEqual([
			contextOf(1, 'stage: "onebox"'),
			removedOf(2, "traffic: 1"),
			addedOf(2, "traffic: 2"),
			contextOf(3, 'notify: "#deploys"'),
		]);
	});

	test("property fixtures: every non-added line rebuilds before, every non-removed line rebuilds after", () => {
		const fixtures: Array<[string, string]> = [
			["", "entirely\nnew\ncontent"],
			["old\ncontent\nonly", ""],
			["a\nb\nc\nd", "a\nb\nc\nd"],
			["config: {\n  retries: 3\n}\n", 'config: {\n  retries: 5\n}\ntimeout: "30s"\n'],
			["one\ntwo\nthree\nfour\nfive", "one\nTWO\nthree\nfive\nsix\nseven"],
			["delete me", "keep\nthis"],
		];
		for (const [a, b] of fixtures) {
			const lines = diffLines(a, b);
			expect(beforeTextOf(lines)).toBe(a.replace(/\n$/, ""));
			expect(afterTextOf(lines)).toBe(b.replace(/\n$/, ""));
		}
	});
});

describe("diffLines scale and correctness", () => {
	test("a deterministic pseudo-random sweep always reconstructs both sides", () => {
		let seed = 7;
		const next = (limit: number) => {
			seed = (seed * 1103515245 + 12345) % 2147483648;
			return seed % limit;
		};
		for (let round = 0; round < 60; round++) {
			const a = Array.from({ length: next(12) }, () => `l${String(next(4))}`).join("\n");
			const b = Array.from({ length: next(12) }, () => `l${String(next(4))}`).join("\n");
			const lines = diffLines(a, b);
			expect(beforeTextOf(lines)).toBe(a);
			expect(afterTextOf(lines)).toBe(b);
		}
	});

	test("two 5k-line files with scattered edits diff inside 100ms", () => {
		const before = Array.from({ length: 5000 }, (_, i) => `line ${String(i)}`).join("\n");
		const after = Array.from({ length: 5000 }, (_, i) =>
			i % 50 === 0 ? `changed ${String(i)}` : `line ${String(i)}`,
		).join("\n");
		const started = performance.now();
		const lines = diffLines(before, after);
		const elapsed = performance.now() - started;
		expect(afterTextOf(lines)).toBe(after);
		expect(elapsed < 100).toBe(true);
	});
});

describe("collapseContext", () => {
	test("folds the middle of a long unchanged run, keeping context on both sides", () => {
		const lines = [
			removedOf(1),
			addedOf(1),
			...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => contextOf(n)),
			removedOf(12),
			addedOf(12),
			...[13, 14, 15, 16, 17].map((n) => contextOf(n)),
		];
		expect(collapseContext(lines, 3)).toEqual([
			removedOf(1),
			addedOf(1),
			contextOf(2),
			contextOf(3),
			contextOf(4),
			{ kind: "fold", count: 4, start: 5 },
			contextOf(9),
			contextOf(10),
			contextOf(11),
			removedOf(12),
			addedOf(12),
			contextOf(13),
			contextOf(14),
			contextOf(15),
			contextOf(16),
			contextOf(17),
		]);
	});

	test("a leading run keeps its last context lines, a trailing run its first", () => {
		const lines = [
			...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => contextOf(n)),
			removedOf(9),
			addedOf(9),
			...[10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map((n) => contextOf(n)),
		];
		const entries = collapseContext(lines, 3);
		expect(entries.at(0)).toEqual({ kind: "fold", count: 5, start: 0 });
		expect(entries.slice(1, 4)).toEqual([contextOf(6), contextOf(7), contextOf(8)]);
		expect(entries.at(-1)).toEqual({ kind: "fold", count: 7, start: 13 });
		expect(entries.slice(-4, -1)).toEqual([contextOf(10), contextOf(11), contextOf(12)]);
	});

	test("runs of at most 2 × context stay unfolded", () => {
		const lines = [1, 2, 3, 4, 5, 6].map((n) => contextOf(n));
		expect(collapseContext(lines, 3)).toEqual(lines);
	});

	test("context 0 folds every unchanged run entirely", () => {
		const lines = [contextOf(1), contextOf(2), removedOf(3), addedOf(3), contextOf(4), contextOf(5)];
		expect(collapseContext(lines, 0)).toEqual([
			{ kind: "fold", count: 2, start: 0 },
			removedOf(3),
			addedOf(3),
			{ kind: "fold", count: 2, start: 4 },
		]);
	});

	test("an all-context diff folds down to one disclosure", () => {
		const lines = [contextOf(1), contextOf(2), contextOf(3), contextOf(4), contextOf(5)];
		expect(collapseContext(lines, 2)).toEqual([{ kind: "fold", count: 5, start: 0 }]);
	});
});
