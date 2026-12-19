import { describe, expect, test } from "bun:test";
import { flattenVisible } from "./tree-flatten";

type Node = { id: string; children?: Node[] };

const tree: Node[] = [
	{
		id: "root",
		children: [{ id: "a", children: [{ id: "a1" }, { id: "a2" }] }, { id: "b" }, { id: "c", children: [{ id: "c1" }] }],
	},
	{ id: "second" },
];

describe("flattenVisible", () => {
	test("an empty expanded set shows the top level with collapsed parents", () => {
		expect(flattenVisible(tree, [], null)).toEqual([
			{ id: "root", parentId: null, hasChildren: true },
			{ id: "second", parentId: null, hasChildren: false },
		]);
	});

	test("expanded branches render parents immediately followed by their children", () => {
		expect(flattenVisible(tree, ["root"], null).map((row) => row.id)).toEqual(["root", "a", "b", "c", "second"]);
	});

	test("deeper levels need every ancestor expanded", () => {
		const rows = flattenVisible(tree, ["root", "a"], null);
		expect(rows.map((row) => row.id)).toEqual(["root", "a", "a1", "a2", "b", "c", "second"]);
		expect(rows.find((row) => row.id === "a1")).toEqual({ id: "a1", parentId: "a", hasChildren: false });
		expect(rows.find((row) => row.id === "c")).toEqual({ id: "c", parentId: "root", hasChildren: true });
	});

	test("a collapsed mid-level branch hides its whole subtree", () => {
		const rows = flattenVisible(tree, ["root", "c"], null);
		expect(rows.map((row) => row.id)).toEqual(["root", "a", "b", "c", "c1", "second"]);
	});

	test("parentId is null at the top level and the parent's id below", () => {
		const rows = flattenVisible(tree, ["root", "a", "c"], null);
		expect(rows.map((row) => [row.id, row.parentId])).toEqual([
			["root", null],
			["a", "root"],
			["a1", "a"],
			["a2", "a"],
			["b", "root"],
			["c", "root"],
			["c1", "c"],
			["second", null],
		]);
	});

	test("WaterfallSpan-shaped nodes (extra payload fields) flatten the same way", () => {
		const spans = [
			{
				id: "run",
				label: "POST /runs",
				start: 0,
				duration: 920,
				children: [{ id: "child", label: "child", start: 10, duration: 20 }],
			},
		];
		expect(flattenVisible(spans, ["run"], null)).toEqual([
			{ id: "run", parentId: null, hasChildren: true },
			{ id: "child", parentId: "run", hasChildren: false },
		]);
	});
});
