import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createSignal, flush } from "solid-js";
import { cleanup, fireEvent, render } from "../../test/solid";
import { JsonTree } from "./json-tree";
import { jsonToNodes, type JsonTreeNode, type JsonValue } from "./json-tree-model";

const treeCss = () => readFileSync(new URL("../styles/components/tree.css", import.meta.url), "utf8");
const jsonTreeCss = () => readFileSync(new URL("../styles/components/json-tree.css", import.meta.url), "utf8");

afterEach(cleanup);

const STAGES = [
	{ name: "staging", traffic: 0, bake: "0m" },
	{ name: "onebox", traffic: 1, bake: "30m" },
	{ name: "wave1", traffic: 10, bake: "1h" },
	{ name: "full", traffic: 100, bake: "0m" },
];

const RUN: JsonValue = {
	id: "r_9f2c",
	package: "anthropic-search",
	stages: STAGES,
	attempt: 2,
	duration_ms: 4213,
	cached: false,
	error: null,
};

// Rows are addressed by id: nested role=group children contribute to the treeitem's
// accessible name, so role+name queries are ambiguous (Tree #38).
const row = (screen: ReturnType<typeof render>, id: string) => screen.container.querySelector(`[data-tree-id="${id}"]`);

describe("JsonTree rendering", () => {
	test("primitive rows carry their type class and quoted strings; containers show an aria-hidden preview", () => {
		const screen = render(() => <JsonTree value={RUN} label="run" />);
		const valueSpan = (id: string) => row(screen, id)?.querySelector(".json-tree-value");
		expect(valueSpan("/id")?.textContent).toBe('"r_9f2c"');
		expect(valueSpan("/id")?.classList.contains("json-tree-string")).toBe(true);
		expect(valueSpan("/attempt")?.textContent).toBe("2");
		expect(valueSpan("/attempt")?.classList.contains("json-tree-number")).toBe(true);
		expect(valueSpan("/cached")?.textContent).toBe("false");
		expect(valueSpan("/cached")?.classList.contains("json-tree-boolean")).toBe(true);
		expect(valueSpan("/error")?.textContent).toBe("null");
		expect(valueSpan("/error")?.classList.contains("json-tree-null")).toBe(true);
		// Primitive rows have no preview span.
		expect(row(screen, "/id")?.querySelector(".json-tree-preview")).toBeNull();

		const preview = row(screen, "/stages")?.querySelector(".json-tree-preview");
		expect(preview?.getAttribute("aria-hidden")).toBe("true");
		expect(preview?.textContent).toBe('[{name: "staging", traffic: 0, bake: "0m"}, {…}, {…}, {…}]');
		// The key keeps its colon attached, and the tree is named.
		expect(row(screen, "/stages")?.querySelector(".json-tree-key")?.textContent).toBe("stages:");
		expect(screen.container.querySelector(".tree")?.getAttribute("aria-label")).toBe("run");
		expect(screen.container.querySelector(".tree")?.classList.contains("json-tree")).toBe(true);
	});

	test("the root row uses rootName", () => {
		const screen = render(() => <JsonTree value={RUN} label="run" rootName="payload" />);
		expect(row(screen, "")?.querySelector(".json-tree-key")?.textContent).toBe("payload:");
		expect(row(screen, "")?.getAttribute("aria-label")).toBe("payload, object, 7 keys");
	});

	test("every rendered treeitem's aria-label is the model's a11yLabel", () => {
		const screen = render(() => <JsonTree value={RUN} label="run" />);
		const expected = new Map<string, string>();
		const walk = (nodes: JsonTreeNode[]): void => {
			for (const node of nodes) {
				expected.set(node.id, node.data?.a11yLabel ?? "");
				walk(node.children ?? []);
			}
		};
		walk(jsonToNodes(RUN));
		const rows = [...screen.container.querySelectorAll('[role="treeitem"]')];
		expect(rows).toHaveLength(8);
		for (const element of rows) {
			const expectedLabel = expected.get(element.getAttribute("data-tree-id") ?? "\u0000");
			expect(element.getAttribute("aria-label")).toBe(expectedLabel ?? null);
		}
	});

	test("range rows show no preview and no copy actions", () => {
		const screen = render(() => (
			<JsonTree value={{ items: Array.from({ length: 250 }, (_, i) => i) }} label="big" defaultExpandDepth={3} />
		));
		const range = row(screen, "/items#0-99");
		expect(range?.getAttribute("aria-expanded")).toBe("true");
		expect(range?.querySelector(".json-tree-preview")).toBeNull();
		expect(range?.querySelector(".json-tree-range")?.textContent).toBe("[0 … 99]");
		// The range's own actions zone is empty (child item rows are separate).
		expect(range?.querySelector(".tree-actions")?.textContent).toBe("");
	});
});

describe("JsonTree expansion", () => {
	test("Right expands stages: child rows appear, aria-expanded flips, the row keeps the tab stop, and the preview stays (Q10)", () => {
		const screen = render(() => <JsonTree value={RUN} label="run" />);
		expect(row(screen, "/stages")?.getAttribute("aria-expanded")).toBe("false");
		expect(row(screen, "/stages/0")).toBeNull();

		fireEvent.keyDown(row(screen, "/stages") as HTMLElement, { key: "ArrowRight" });

		// Re-query after the interaction: expanded rows gain children under them.
		const stages = row(screen, "/stages");
		expect(stages?.getAttribute("aria-expanded")).toBe("true");
		expect((stages as HTMLElement).tabIndex).toBe(0);
		for (const i of [0, 1, 2, 3]) {
			expect(row(screen, `/stages/${String(i)}`)).not.toBeNull();
		}
		expect(row(screen, "/stages/0")?.querySelector(".json-tree-preview")?.textContent).toBe(
			'{name: "staging", traffic: 0, bake: "0m"}',
		);
		// Q10: the expanded container row still renders its preview.
		expect(stages?.querySelector(".json-tree-preview")?.textContent).toBe(
			'[{name: "staging", traffic: 0, bake: "0m"}, {…}, {…}, {…}]',
		);

		fireEvent.keyDown(stages as HTMLElement, { key: "ArrowLeft" });
		expect(row(screen, "/stages")?.getAttribute("aria-expanded")).toBe("false");
		expect(row(screen, "/stages/0")).toBeNull();
	});

	test("a value swap keeps the surviving expanded ids and ignores stale ones", () => {
		const [value, setValue] = createSignal<JsonValue>(RUN);
		const screen = render(() => <JsonTree value={value()} label="run" />);
		fireEvent.keyDown(row(screen, "/stages") as HTMLElement, { key: "ArrowRight" });
		expect(row(screen, "/stages")?.getAttribute("aria-expanded")).toBe("true");

		// The swap still has /stages — it stays expanded without re-seeding.
		setValue({ id: "r_next", package: "anthropic-search", stages: STAGES });
		flush();
		expect(row(screen, "/stages")?.getAttribute("aria-expanded")).toBe("true");
		expect(row(screen, "/stages/0")).not.toBeNull();

		// A swap without /stages ignores the stale id instead of throwing.
		setValue({ id: "r_other", note: "no stages here" });
		flush();
		expect(row(screen, "/stages")).toBeNull();
		expect(row(screen, "")?.getAttribute("aria-expanded")).toBe("true");

		// The id was kept, so /stages comes back expanded.
		setValue(RUN);
		flush();
		expect(row(screen, "/stages")?.getAttribute("aria-expanded")).toBe("true");
	});

	test("defaultExpandDepth seeds the initial expansion once", () => {
		const screen = render(() => <JsonTree value={RUN} label="run" defaultExpandDepth={2} />);
		expect(row(screen, "")?.getAttribute("aria-expanded")).toBe("true");
		expect(row(screen, "/stages")?.getAttribute("aria-expanded")).toBe("true");
		expect(row(screen, "/stages/0")).not.toBeNull();
	});
});

describe("JsonTree copy actions", () => {
	test("copy value and copy path write through the injected clipboard and flash the check icon", async () => {
		const writes: string[] = [];
		const clipboard = (text: string) => {
			writes.push(text);
			return Promise.resolve();
		};
		const screen = render(() => <JsonTree value={RUN} label="run" clipboard={clipboard} />);
		const idRow = row(screen, "/id");
		const copyValue = idRow?.querySelector('button[aria-label="Copy value"]');
		const copyPath = idRow?.querySelector('button[aria-label="Copy path"]');
		expect(copyValue).not.toBeNull();
		expect(copyPath).not.toBeNull();

		fireEvent.click(copyValue as HTMLElement);
		expect(writes).toEqual(['"r_9f2c"']);
		// The promise continuation runs after a microtask drain, then the icon flips.
		await Promise.resolve();
		flush();
		expect(copyValue?.querySelector(".json-tree-copied")).not.toBeNull();
		expect(copyPath?.querySelector(".json-tree-copied")).toBeNull();

		fireEvent.click(copyPath as HTMLElement);
		expect(writes).toEqual(['"r_9f2c"', "/id"]);
		await Promise.resolve();
		flush();
		expect(copyPath?.querySelector(".json-tree-copied")).not.toBeNull();
	});

	test("copy path carries its own link glyph, not IconCopy", () => {
		const screen = render(() => <JsonTree value={RUN} label="run" />);
		const copyValue = row(screen, "/id")?.querySelector('button[aria-label="Copy value"] svg');
		const copyPath = row(screen, "/id")?.querySelector('button[aria-label="Copy path"] svg');
		expect(copyValue?.innerHTML).toContain("<rect");
		// The link glyph's two chain halves; IconCopy's rect must not be reused.
		expect(copyPath?.innerHTML).toContain("M10 13a5 5 0 0 0 7.54.54");
		expect(copyPath?.innerHTML).not.toContain("<rect");
	});

	test("only the hovered row reveals its actions: the CSS keys on the row itself, not descendants", () => {
		// happy-dom has no hover, so the reveal contract is asserted at the CSS-text level.
		expect(treeCss()).not.toMatch(/\.tree-node:hover\s+\.tree-actions/);
		expect(treeCss()).toContain(".tree-main:hover .tree-actions");
		expect(treeCss()).toContain(".tree-node:focus-visible > .tree-main .tree-actions");
		// The row tint is keyed on .tree-main:hover too, so ancestors never tint.
		expect(jsonTreeCss()).toContain(".json-tree .tree-main:hover");
		expect(jsonTreeCss()).not.toContain(".tree-node:hover");
	});

	test("the actions hang out of flow at the row's end, over a --bg-alt backing", () => {
		const block = jsonTreeCss().match(/\.json-tree \.tree-actions \{[^}]*\}/)?.[0] ?? "";
		expect(block).toContain("position: absolute;");
		expect(block).toContain("inset-inline-end: 0;");
		expect(block).toContain("background: var(--bg-alt);");
	});

	test("c copies the value and Shift+C copies the path from a focused row, with the same flash", async () => {
		const writes: string[] = [];
		const clipboard = (text: string) => {
			writes.push(text);
			return Promise.resolve();
		};
		const screen = render(() => <JsonTree value={RUN} label="run" clipboard={clipboard} />);
		const idRow = row(screen, "/id") as HTMLElement;
		idRow.focus();

		fireEvent.keyDown(idRow, { key: "c" });
		expect(writes).toEqual(['"r_9f2c"']);
		await Promise.resolve();
		flush();
		expect(idRow.querySelector('button[aria-label="Copy value"] .json-tree-copied')).not.toBeNull();

		fireEvent.keyDown(row(screen, "/id") as HTMLElement, { key: "C", shiftKey: true });
		expect(writes).toEqual(['"r_9f2c"', "/id"]);
		await Promise.resolve();
		flush();
		expect(idRow.querySelector('button[aria-label="Copy path"] .json-tree-copied')).not.toBeNull();
	});

	test("copy keys from an interactive descendant (the copy button) are ignored", () => {
		const writes: string[] = [];
		const clipboard = (text: string) => {
			writes.push(text);
			return Promise.resolve();
		};
		const screen = render(() => <JsonTree value={RUN} label="run" clipboard={clipboard} />);
		const copyValue = row(screen, "/id")?.querySelector('button[aria-label="Copy value"]') as HTMLElement;
		fireEvent.keyDown(copyValue, { key: "c" });
		fireEvent.keyDown(copyValue, { key: "C", shiftKey: true });
		expect(writes).toEqual([]);
	});

	test("a plain letter key on a container row copies nothing; range rows are skipped", () => {
		const writes: string[] = [];
		const clipboard = (text: string) => {
			writes.push(text);
			return Promise.resolve();
		};
		const screen = render(() => (
			<JsonTree
				value={{ items: Array.from({ length: 250 }, (_, i) => i) }}
				label="big"
				defaultExpandDepth={2}
				clipboard={clipboard}
			/>
		));
		const rangeRow = row(screen, "/items#0-99") as HTMLElement;
		fireEvent.keyDown(rangeRow, { key: "c" });
		fireEvent.keyDown(rangeRow, { key: "C", shiftKey: true });
		expect(writes).toEqual([]);
		// The keys were released to the tree, not consumed: arrows still work.
		fireEvent.keyDown(rangeRow, { key: "ArrowRight" });
		expect(row(screen, "/items#0-99")?.getAttribute("aria-expanded")).toBe("true");
		fireEvent.keyDown(row(screen, "/items#0-99") as HTMLElement, { key: "ArrowDown" });
		expect(document.activeElement?.getAttribute("data-tree-id")).toBe("/items/0");
	});

	test("copy={false} removes the actions and ignores the copy keys", () => {
		const writes: string[] = [];
		const clipboard = (text: string) => {
			writes.push(text);
			return Promise.resolve();
		};
		const screen = render(() => <JsonTree value={RUN} label="run" copy={false} clipboard={clipboard} />);
		expect(screen.container.querySelector('button[aria-label="Copy value"]')).toBeNull();
		expect(screen.container.querySelector('button[aria-label="Copy path"]')).toBeNull();
		const idRow = row(screen, "/id") as HTMLElement;
		idRow.focus();
		fireEvent.keyDown(idRow, { key: "c" });
		fireEvent.keyDown(idRow, { key: "C", shiftKey: true });
		expect(writes).toEqual([]);
	});
});
