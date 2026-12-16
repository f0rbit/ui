import { describe, expect, test } from "bun:test";
import { rankItems, substringRank } from "./rank";
import type { Rank, Ranked } from "./rank";

const thresholdRank: Rank<number> = (query, item) => (item < Number(query) ? item : null);

const scores: Rank<string> = (query, item) => {
	if (item === "b") {
		if (query === "nan") return NaN;
		if (query === "pos") return Infinity;
		if (query === "neg") return -Infinity;
	}
	return 0;
};

describe("rankItems", () => {
	test("orders by score, lowest first, carrying the input index", () => {
		expect(rankItems([30, 10, 20], "100", thresholdRank)).toEqual([
			{ item: 10, index: 1, score: 10 },
			{ item: 20, index: 2, score: 20 },
			{ item: 30, index: 0, score: 30 },
		]);
	});

	test("a null score hides the item", () => {
		const result = rankItems([30, 10, 20], "15", thresholdRank);
		expect(result.map((entry) => entry.item)).toEqual([10]);
	});

	test("a non-finite score (NaN, ±Infinity) hides the item", () => {
		for (const query of ["nan", "pos", "neg"]) {
			expect(rankItems(["a", "b"], query, scores)).toEqual([{ item: "a", index: 0, score: 0 }]);
		}
	});

	test("equal scores keep input order", () => {
		const result = rankItems([5, 5, 5], "100", thresholdRank);
		expect(result.map((entry) => entry.index)).toEqual([0, 1, 2]);
	});

	test("empty input ranks to an empty list", () => {
		expect(rankItems([], "x", thresholdRank)).toEqual<Ranked<number>[]>([]);
	});
});

describe("substringRank", () => {
	type Entry = { label: string; keywords?: string };

	const entries: Entry[] = [
		{ label: "Copy Link", keywords: "url clipboard" },
		{ label: "Toggle Sidebar" },
		{ label: "Settings", keywords: "Preferences" },
	];
	const [copyLink, toggleSidebar, settings] = entries;

	const rank = substringRank((entry: Entry) => `${entry.label} ${entry.keywords ?? ""}`);

	test("an empty query scores every item 0", () => {
		expect(rank("", settings)).toBe(0);
	});

	test("matches case-insensitively over the extracted text", () => {
		expect(rank("link", copyLink)).toBe(0);
		expect(rank("PREF", settings)).toBe(0);
	});

	test("a miss hides the item", () => {
		expect(rank("zoom", toggleSidebar)).toBeNull();
	});
});
