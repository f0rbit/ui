import { describe, expect, test } from "bun:test";
import {
	DEFAULT_CHUNK_SIZE,
	idsToDepth,
	jsonToNodes,
	previewOf,
	type JsonTreeNode,
	type JsonValue,
} from "./json-tree-model";

const STAGES = [
	{ name: "staging", traffic: 0, bake: "0m" },
	{ name: "onebox", traffic: 1, bake: "30m" },
	{ name: "wave1", traffic: 10, bake: "1h" },
	{ name: "full", traffic: 100, bake: "0m" },
];

const GATES = {
	"staging→onebox": { type: "manual" },
	"onebox→wave1": { type: "auto", afterBake: true },
	"wave1→wave2": { type: "auto", afterBake: true },
};

/** The run fixture's key order matches the 4:B reference: stages sits third so the
   budget cut lands after it. */
const RUN: JsonValue = {
	id: "r_9f2c",
	package: "anthropic-search",
	stages: STAGES,
	attempt: 2,
	duration_ms: 4213,
	cached: false,
	error: null,
};

const idsOf = (nodes: JsonTreeNode[]): string[] => nodes.flatMap((n) => [n.id, ...idsOf(n.children ?? [])]);

const nodeAt = (nodes: JsonTreeNode[], id: string): JsonTreeNode | undefined => {
	for (const node of nodes) {
		if (node.id === id) return node;
		const found = nodeAt(node.children ?? [], id);
		if (found) return found;
	}
	return undefined;
};

const kindsOfEveryNode = (
	nodes: JsonTreeNode[],
): Array<{ id: string; kind: string | undefined; has_preview: boolean }> =>
	nodes.flatMap((node) => [
		{
			id: node.id,
			kind: node.data?.kind,
			has_preview: node.data?.preview !== undefined,
		},
		...kindsOfEveryNode(node.children ?? []),
	]);

describe("previewOf — 4:B reference outputs", () => {
	test("stages keeps its first entry whole, then collapsed entries within the budget", () => {
		expect(previewOf(STAGES)).toBe('[{name: "staging", traffic: 0, bake: "0m"}, {…}, {…}, {…}]');
	});

	test("a stage is fully visible", () => {
		expect(previewOf(STAGES[0])).toBe('{name: "staging", traffic: 0, bake: "0m"}');
	});

	test("gates quotes non-identifier keys and collapses values that do not fit", () => {
		expect(previewOf(GATES)).toBe('{"staging→onebox": {type: "manual"}, "onebox→wave1": {…}, …}');
	});

	test("run cuts after the third entry with the stages array collapsed", () => {
		expect(previewOf(RUN)).toBe('{id: "r_9f2c", package: "anthropic-search", stages: […], …}');
	});

	test("empty containers render {} and []", () => {
		expect(previewOf({})).toBe("{}");
		expect(previewOf([])).toBe("[]");
	});

	test("short arrays list their values", () => {
		expect(previewOf([1, 2, 3])).toBe("[1, 2, 3]");
	});

	test("a 30-character string is cut to 23 characters plus … inside the quotes", () => {
		expect(previewOf("abcdefghijklmnopqrstuvwxyz0123")).toBe('"abcdefghijklmnopqrstuvw…"');
	});

	test("the string cut keeps a 24-character value and cuts a 25-character one", () => {
		expect(previewOf("abcdefghijklmnopqrstuvwx")).toBe('"abcdefghijklmnopqrstuvwx"');
		expect(previewOf("abcdefghijklmnopqrstuvwxy")).toBe('"abcdefghijklmnopqrstuvw…"');
	});

	test("quoted keys escape only through JSON, never through the pointer rules", () => {
		expect(previewOf({ "a/b": 1, "c~d": 2, $x_9: 3 })).toBe('{"a/b": 1, "c~d": 2, $x_9: 3}');
	});

	test("nested containers get a one-level preview; empty ones stay {}", () => {
		expect(previewOf({ a: { b: { c: 1 } } })).toBe("{a: {b: {…}}}");
		expect(previewOf({ a: {} })).toBe("{a: {}}");
	});

	test("an entry landing at exactly 60 characters is included; at 61 it is replaced by …", () => {
		// Two 29-character primitive entries reach exactly 60; the third is replaced.
		const at60 = { ["a".repeat(26)]: 1, ["b".repeat(26)]: 1, c: 1 };
		expect(previewOf(at60)).toBe(`{${"a".repeat(26)}: 1, ${"b".repeat(26)}: 1, …}`);
		// One more key character pushes the second entry to 61 — it is replaced.
		const at61 = { ["a".repeat(26)]: 1, ["b".repeat(27)]: 1, c: 1 };
		expect(previewOf(at61)).toBe(`{${"a".repeat(26)}: 1, …}`);
	});

	test("null, booleans and numbers render as themselves", () => {
		expect(previewOf({ a: null, b: true, c: false, d: -1.5 })).toBe("{a: null, b: true, c: false, d: -1.5}");
	});
});

describe("previewOf — bounded cost", () => {
	test("a 100,000-element array is visited at most a budget's worth", () => {
		let reads = 0;
		const big = Array.from({ length: 100_000 }, (_, i) => ({ i, name: "x" }));
		const proxy = new Proxy(big, {
			get(target: JsonValue[], prop: string | symbol, receiver: unknown): unknown {
				if (typeof prop === "string" && /^\d+$/.test(prop)) reads += 1;
				return Reflect.get(target, prop, receiver);
			},
		});
		const preview = previewOf(proxy);
		expect(preview.startsWith('[{i: 0, name: "x"}')).toBe(true);
		expect(reads).toBeGreaterThan(0);
		expect(reads).toBeLessThanOrEqual(60);
	});
});

describe("jsonToNodes", () => {
	test("ids are RFC 6901 pointers with ~0/~1 escapes", () => {
		const [root] = jsonToNodes({ "a/b": 1, "c~d": { e: 2 } });
		expect(root.id).toBe("");
		expect(idsOf(root.children ?? [])).toEqual(["/a~1b", "/c~0d", "/c~0d/e"]);
		expect(nodeAt(root.children ?? [], "/c~0d/e")?.data?.a11yLabel).toBe("e: 2");
	});

	test("empty object and array values have no children", () => {
		const [root] = jsonToNodes({ a: {}, b: [] });
		const a = nodeAt([root], "/a");
		const b = nodeAt([root], "/b");
		expect(a?.children).toEqual([]);
		expect(b?.children).toEqual([]);
		expect(a?.data?.preview).toBe("{}");
		expect(b?.data?.preview).toBe("[]");
	});

	test("250-item arrays chunk into range rows without previews; items keep true pointers", () => {
		const [root] = jsonToNodes({ items: Array.from({ length: 250 }, (_, i) => i) });
		const items = nodeAt([root], "/items");
		expect(items?.children?.map((child) => child.id)).toEqual(["/items#0-99", "/items#100-199", "/items#200-249"]);
		const firstRange = items?.children?.[0];
		expect(firstRange?.data?.kind).toBe("range");
		expect(firstRange?.data?.preview).toBeUndefined();
		expect(firstRange?.data?.a11yLabel).toBe("0 … 99, array, 100 items");
		expect(firstRange?.children?.at(0)?.id).toBe("/items/0");
		expect(firstRange?.children?.at(-1)?.id).toBe("/items/99");
		const lastRange = items?.children?.at(-1);
		expect(lastRange?.children?.at(-1)?.id).toBe("/items/249");
		expect(lastRange?.children?.at(-1)?.data?.a11yLabel).toBe("249: 249");
	});

	test("an array at exactly the chunk size does not chunk", () => {
		const [root] = jsonToNodes({ items: Array.from({ length: DEFAULT_CHUNK_SIZE }, (_, i) => i) });
		const items = nodeAt([root], "/items");
		expect(items?.children?.at(0)?.id).toBe("/items/0");
		expect(items?.children?.at(-1)?.id).toBe("/items/99");
	});

	test("null at root is a single leaf row", () => {
		const [root] = jsonToNodes(null);
		expect(root.id).toBe("");
		expect(root.children).toBeUndefined();
		expect(root.data?.kind).toBe("null");
		expect(root.data?.a11yLabel).toBe("root: null");
	});

	test("a11y labels: containers count, primitives read key: value with strings cut at 80", () => {
		const [root] = jsonToNodes(RUN, DEFAULT_CHUNK_SIZE, "run");
		expect(root.data?.a11yLabel).toBe("run, object, 7 keys");
		expect(nodeAt([root], "/stages")?.data?.a11yLabel).toBe("stages, array, 4 items");
		expect(nodeAt([root], "/id")?.data?.a11yLabel).toBe("id: r_9f2c");
		expect(nodeAt([root], "/error")?.data?.a11yLabel).toBe("error: null");
		const [long] = jsonToNodes({ k: "x".repeat(100) });
		expect(nodeAt([long], "/k")?.data?.a11yLabel).toBe(`k: ${"x".repeat(79)}…`);
	});

	test("rootName renames the root row without touching child pointers", () => {
		const [root] = jsonToNodes({ a: 1 }, DEFAULT_CHUNK_SIZE, "payload");
		expect(root.id).toBe("");
		expect(root.data?.a11yLabel).toBe("payload, object, 1 keys");
	});

	test("every container carries a preview; primitives and ranges do not", () => {
		const [root] = jsonToNodes(RUN);
		for (const entry of kindsOfEveryNode([root])) {
			const isContainerKind = entry.kind === "object" || entry.kind === "array";
			expect(entry.has_preview).toBe(isContainerKind);
		}
	});
});

describe("idsToDepth", () => {
	test("collects ids down to max_depth, root first", () => {
		const nodes = jsonToNodes(RUN);
		expect(idsToDepth(nodes, 0)).toEqual([""]);
		expect(idsToDepth(nodes, 1)).toEqual([
			"",
			"/id",
			"/package",
			"/stages",
			"/attempt",
			"/duration_ms",
			"/cached",
			"/error",
		]);
	});
});
