import { describe, expect, test } from "bun:test";
import { defaultRange, spanGeometry, spanIndex, spanRows, type WaterfallSpan } from "./waterfall-model";

/** The plan's run fixture: the demo trace on a 0–1200 ms axis. */
const RUN: WaterfallSpan[] = [
	{
		id: "root",
		label: "POST /runs",
		start: 0,
		duration: 920,
		children: [
			{ id: "grants", label: "grants.check", start: 12, duration: 64 },
			{
				id: "corpus",
				label: "corpus.upload",
				start: 80,
				duration: 310,
				children: [
					{ id: "r2", label: "r2.put", start: 96, duration: 140 },
					{ id: "d1", label: "d1.insert", start: 240, duration: 136 },
				],
			},
			{ id: "vault", label: "vault.messages", start: 400, duration: 470, tone: "error" },
			{ id: "pulse", label: "pulse.emit", start: 880, duration: 30 },
		],
	},
];

describe("defaultRange", () => {
	test("is min start to max end across every nesting level", () => {
		expect(defaultRange(RUN)).toEqual([0, 920]);
	});

	test("is empty → [0, 0] and ignores a later start for the low edge", () => {
		expect(defaultRange([])).toEqual([0, 0]);
		expect(defaultRange([{ id: "a", label: "a", start: 300, duration: 100 }])).toEqual([300, 400]);
	});
});

describe("spanGeometry", () => {
	test("an in-range span maps to its percent window", () => {
		expect(spanGeometry(RUN.at(0)?.children?.at(2) ?? RUN[0], [0, 1200])).toEqual({
			start: 33.3333,
			size: 39.1667,
			end: 72.5,
		});
		expect(spanGeometry(RUN.at(0)?.children?.at(2) ?? RUN[0], defaultRange(RUN))).toEqual({
			start: 43.4783,
			size: 51.087,
			end: 94.5652,
		});
	});

	test("clips at both edges", () => {
		const span = { id: "s", label: "s", start: -100, duration: 400 };
		expect(spanGeometry(span, [0, 1200])).toEqual({ start: 0, size: 25, end: 25 });
		const tail = { id: "t", label: "t", start: 1000, duration: 500 };
		expect(spanGeometry(tail, [0, 1200])).toEqual({ start: 83.3333, size: 16.6667, end: 100 });
	});

	test("null for a span fully outside or empty inside the range", () => {
		expect(spanGeometry({ id: "x", label: "x", start: 2000, duration: 10 }, [0, 1200])).toBeNull();
		expect(spanGeometry({ id: "y", label: "y", start: 500, duration: 0 }, [0, 1200])).toBeNull();
	});
});

describe("spanIndex", () => {
	test("carries level/posinset/setsize/parent for every span, visible or not", () => {
		const index = spanIndex(RUN);
		expect(index.get("root")).toEqual({ level: 0, posinset: 1, setsize: 1, parentId: null, hasChildren: true });
		expect(index.get("d1")).toEqual({ level: 2, posinset: 2, setsize: 2, parentId: "corpus", hasChildren: false });
		expect(index.get("vault")).toEqual({ level: 1, posinset: 3, setsize: 4, parentId: "root", hasChildren: false });
		expect(index.size).toBe(7);
	});
});

describe("spanRows", () => {
	test("fully expanded: draw order with each row's ARIA metadata", () => {
		const rows = spanRows(RUN, ["root", "corpus"]);
		expect(rows.map((row) => row.span.id)).toEqual(["root", "grants", "corpus", "r2", "d1", "vault", "pulse"]);
		const corpus = rows.find((row) => row.span.id === "corpus");
		expect(corpus?.level).toBe(1);
		expect(corpus?.posinset).toBe(2);
		expect(corpus?.setsize).toBe(4);
		expect(corpus?.parentId).toBe("root");
		expect(corpus?.hasChildren).toBe(true);
	});

	test("collapsed branches drop whole subtrees but keep the siblings' numbering", () => {
		const rows = spanRows(RUN, ["root"]);
		expect(rows.map((row) => row.span.id)).toEqual(["root", "grants", "corpus", "vault", "pulse"]);
		const vault = rows.find((row) => row.span.id === "vault");
		expect([vault?.level, vault?.posinset, vault?.setsize]).toEqual([1, 3, 4]);
	});

	test("nothing expanded shows only the top level", () => {
		expect(spanRows(RUN, []).map((row) => row.span.id)).toEqual(["root"]);
	});
});
