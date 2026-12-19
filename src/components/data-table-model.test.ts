import { describe, expect, test } from "bun:test";
import { headerState, nextSort, selectRange, sortRows, type SortableColumn } from "./data-table-model";

type Row = { name: string; runs?: number };

describe("sortRows", () => {
	const numeric: Row[] = [
		{ name: "c", runs: 3 },
		{ name: "a", runs: 1 },
		{ name: "b", runs: 2 },
	];
	const columns: SortableColumn<Row>[] = [{ key: "name" }, { key: "runs", sortValue: (row: Row) => row.runs ?? null }];

	test("sorts numbers ascending and descending with a sortValue", () => {
		expect(sortRows(numeric, columns, { key: "runs", direction: "ascending" }).map((row) => row.runs)).toEqual([
			1, 2, 3,
		]);
		expect(sortRows(numeric, columns, { key: "runs", direction: "descending" }).map((row) => row.runs)).toEqual([
			3, 2, 1,
		]);
	});

	test("defaults to the row's raw column value", () => {
		expect(sortRows(numeric, columns, { key: "name", direction: "ascending" }).map((row) => row.name)).toEqual([
			"a",
			"b",
			"c",
		]);
	});

	test("stable with equal keys in both directions", () => {
		const tied = [
			{ name: "first", runs: 1 },
			{ name: "second", runs: 1 },
			{ name: "third", runs: 1 },
		];
		const tiedColumns = [{ key: "runs", sortValue: (row: (typeof tied)[number]) => row.runs }];
		expect(sortRows(tied, tiedColumns, { key: "runs", direction: "ascending" }).map((row) => row.name)).toEqual([
			"first",
			"second",
			"third",
		]);
		expect(sortRows(tied, tiedColumns, { key: "runs", direction: "descending" }).map((row) => row.name)).toEqual([
			"first",
			"second",
			"third",
		]);
	});

	test("nulls last in both directions", () => {
		const gappy = [{ name: "set", runs: 1 }, { name: "hole" }, { name: "set2", runs: 5 }];
		expect(sortRows(gappy, columns, { key: "runs", direction: "ascending" }).map((row) => row.name)).toEqual([
			"set",
			"set2",
			"hole",
		]);
		expect(sortRows(gappy, columns, { key: "runs", direction: "descending" }).map((row) => row.name)).toEqual([
			"set2",
			"set",
			"hole",
		]);
	});

	test("numeric string collation orders a2 before a10", () => {
		const versions = [{ tag: "a2" }, { tag: "a10" }, { tag: "a1" }];
		const versionColumns = [{ key: "tag" }];
		expect(sortRows(versions, versionColumns, { key: "tag", direction: "ascending" }).map((row) => row.tag)).toEqual([
			"a1",
			"a2",
			"a10",
		]);
	});

	test("compares dates by time", () => {
		const dated = [{ at: new Date("2026-12-03") }, { at: new Date("2026-01-01") }, { at: new Date("2026-06-15") }];
		const dateColumns = [{ key: "at" }];
		const sorted = sortRows(dated, dateColumns, { key: "at", direction: "ascending" });
		expect(sorted.map((row) => row.at.getTime())).toEqual([
			new Date("2026-01-01").getTime(),
			new Date("2026-06-15").getTime(),
			new Date("2026-12-03").getTime(),
		]);
	});

	test("no sort returns the rows as given", () => {
		const rows = [{ name: "b" }, { name: "a" }];
		expect(sortRows(rows, columns, null)).toBe(rows);
	});

	test("a sort key with no column returns the rows as given", () => {
		expect(sortRows(numeric, columns, { key: "missing", direction: "ascending" })).toBe(numeric);
	});
});

describe("nextSort", () => {
	test("a new column starts ascending", () => {
		expect(nextSort(null, "name")).toEqual({ key: "name", direction: "ascending" });
		expect(nextSort({ key: "runs", direction: "descending" }, "name")).toEqual({
			key: "name",
			direction: "ascending",
		});
	});

	test("the same column cycles ascending → descending → ascending", () => {
		expect(nextSort({ key: "name", direction: "ascending" }, "name")).toEqual({
			key: "name",
			direction: "descending",
		});
		expect(nextSort({ key: "name", direction: "descending" }, "name")).toEqual({
			key: "name",
			direction: "ascending",
		});
	});
});

describe("selectRange", () => {
	const keys = ["a", "b", "c", "d", "e"];

	test("selects the block between the anchor and the target", () => {
		expect(selectRange(keys, 1, 3)).toEqual(["b", "c", "d"]);
	});

	test("works upwards as well as downwards", () => {
		expect(selectRange(keys, 3, 1)).toEqual(["b", "c", "d"]);
	});

	test("a single row when anchor equals target", () => {
		expect(selectRange(keys, 2, 2)).toEqual(["c"]);
	});

	test("clamps out-of-range indices", () => {
		expect(selectRange(keys, -5, 1)).toEqual(["a", "b"]);
		expect(selectRange(keys, 3, 99)).toEqual(["d", "e"]);
	});
});

describe("headerState", () => {
	test("none", () => {
		expect(headerState(0, 5)).toBe("none");
		expect(headerState(0, 0)).toBe("none");
	});

	test("some", () => {
		expect(headerState(3, 5)).toBe("some");
	});

	test("all", () => {
		expect(headerState(5, 5)).toBe("all");
		expect(headerState(6, 5)).toBe("all");
	});
});
