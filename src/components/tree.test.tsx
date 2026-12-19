import { readFileSync } from "node:fs";
import { afterEach, describe, expect, test } from "bun:test";
import { createSignal } from "solid-js";
import { cleanup, fireEvent, render } from "../../test/solid";
import { Tree, type TreeNode } from "./tree";

afterEach(cleanup);

const nodes: TreeNode[] = [
	{ id: "a", label: "alpha", children: [{ id: "a1", label: "alpha one" }] },
	{ id: "b", label: "beta" },
];

// Rows are addressed by id: nested role=group children contribute to the treeitem's accessible
// name, so role+name queries are ambiguous.
const row = (screen: ReturnType<typeof render>, id: string) =>
	screen.container.querySelector(`[data-tree-id="${id}"]`) as HTMLElement;

const css = () => readFileSync(new URL("../styles/components/tree.css", import.meta.url), "utf8");

describe("Tree", () => {
	test("has one tab stop and Down/Up move between rows", () => {
		const screen = render(() => <Tree nodes={nodes} />);
		const alpha = row(screen, "a");
		expect(alpha.getAttribute("tabindex")).toBe("0");
		expect(row(screen, "b").getAttribute("tabindex")).toBe("-1");

		alpha.focus();
		fireEvent.keyDown(alpha, { key: "ArrowDown" });
		const child = row(screen, "a1");
		expect(document.activeElement).toBe(child);
		expect(child.getAttribute("tabindex")).toBe("0");
		expect(alpha.getAttribute("tabindex")).toBe("-1");

		fireEvent.keyDown(child, { key: "ArrowUp" });
		expect(document.activeElement).toBe(alpha);
	});

	test("Left collapses then moves to the parent; Right expands then moves into the children", () => {
		const screen = render(() => <Tree nodes={nodes} />);
		const child = row(screen, "a1");
		fireEvent.keyDown(child, { key: "ArrowLeft" });
		const alpha = row(screen, "a");
		expect(document.activeElement).toBe(alpha);

		fireEvent.keyDown(alpha, { key: "ArrowLeft" });
		expect(alpha.getAttribute("aria-expanded")).toBe("false");
		expect(row(screen, "a1")).toBeNull();

		fireEvent.keyDown(alpha, { key: "ArrowRight" });
		expect(alpha.getAttribute("aria-expanded")).toBe("true");
		expect(document.activeElement).toBe(alpha);

		fireEvent.keyDown(alpha, { key: "ArrowRight" });
		expect(document.activeElement).toBe(row(screen, "a1"));
	});

	test("a plain label is a truncatable .tree-label; a renderNode row is not wrapped in one", () => {
		const plain = render(() => <Tree nodes={nodes} />);
		expect(row(plain, "b").querySelector(".tree-content.tree-label")?.textContent).toBe("beta");
		cleanup();
		const custom = render(() => <Tree nodes={nodes} renderNode={(node) => <b>{node.label}</b>} />);
		const content = row(custom, "b").querySelector(".tree-content");
		expect(content?.classList.contains("tree-label")).toBe(false);
		expect(content?.querySelector("b")?.textContent).toBe("beta");
	});

	test("expanded children nest in a role=group inside the parent treeitem with aria attrs", () => {
		const screen = render(() => <Tree nodes={nodes} defaultExpanded={["a"]} />);
		const alpha = row(screen, "a");
		expect(alpha.getAttribute("aria-level")).toBe("1");
		expect(alpha.getAttribute("aria-setsize")).toBe("2");
		expect(alpha.getAttribute("aria-posinset")).toBe("1");

		const group = alpha.querySelector('[role="group"]');
		expect(group === null).toBe(false);
		expect(group?.contains(alpha)).toBe(false);
		const child = group?.querySelector('[role="treeitem"]');
		expect(child?.getAttribute("aria-level")).toBe("2");
		expect(child?.getAttribute("aria-setsize")).toBe("1");
		expect(child?.getAttribute("aria-posinset")).toBe("1");

		cleanup();
		const collapsed = render(() => <Tree nodes={nodes} defaultExpanded={false} />);
		expect(row(collapsed, "a").querySelector('[role="group"]')).toBeNull();
	});

	test("renderBody adds a body zone in the content column, under the header line", () => {
		const screen = render(() => (
			<Tree nodes={nodes} defaultExpanded={["a"]} renderBody={(node) => <p data-body={node.id}>body {node.label}</p>} />
		));
		const alpha = row(screen, "a");
		const body = alpha.querySelector("[data-body='a']");
		expect(body?.textContent).toBe("body alpha");
		// The body shares the content column with the header line: the zone sits in .tree-col,
		// below .tree-line.
		const zone = body?.parentElement;
		expect(zone?.classList.contains("tree-body")).toBe(true);
		const col = zone?.parentElement;
		expect(col?.classList.contains("tree-col")).toBe(true);
		expect(col?.querySelector(":scope > .tree-line")).not.toBeNull();
		// The chevron stays on the header line (inside .tree-line), not in the body zone.
		expect(col?.querySelector(".tree-line .tree-toggle")).not.toBeNull();
		expect(body?.querySelector(".tree-toggle")).toBeNull();
		// Rows without renderBody have no body zone.
		cleanup();
		const plain = render(() => <Tree nodes={nodes} />);
		expect(plain.container.querySelector(".tree-body")).toBeNull();
	});

	test("the body zone aligns with the content past the toggle via CSS", () => {
		expect(css()).toContain("padding-left: calc(var(--tree-toggle-size) + var(--space-xs));");
	});

	test("leaf rows reserve the toggle square, so siblings at one depth share a content offset", () => {
		const screen = render(() => <Tree nodes={nodes} defaultExpanded={["a"]} />);
		// Leaves ("a1" nested, "b" top-level) render the spacer where a branch renders its toggle;
		// branch rows never render both.
		for (const id of ["a1", "b"]) {
			const line = row(screen, id).querySelector(".tree-line") as HTMLElement;
			expect(line.querySelector(".tree-toggle")).toBeNull();
			expect(line.querySelector(".tree-toggle-spacer")).not.toBeNull();
		}
		const branchLine = row(screen, "a").querySelector(".tree-line") as HTMLElement;
		expect(branchLine.querySelector(".tree-toggle")).not.toBeNull();
		expect(branchLine.querySelector(".tree-toggle-spacer")).toBeNull();
		// The reserved square is identical on both row kinds: the toggle is sized from
		// --tree-toggle-size and the spacer is exactly that wide, so leaf content starts at
		// square + gap just like branch content.
		const treeCss = css();
		expect(treeCss).toContain(".tree-toggle-spacer {\n\tflex: 0 0 var(--tree-toggle-size);\n}");
		expect(treeCss).toContain("--btn-icon-size: var(--tree-toggle-size);");
		// Leaf body zones inset past the reserved square too, via the spacer-presence selector.
		expect(treeCss).toContain(".tree-main:has(.tree-toggle-spacer) .tree-body {");
	});

	test("a tree made only of leaves renders no spacers (a flat list keeps its zero indent)", () => {
		const flat: TreeNode[] = [
			{ id: "x", label: "x" },
			{ id: "y", label: "y" },
		];
		const screen = render(() => <Tree nodes={flat} />);
		expect(screen.container.querySelector(".tree-toggle-spacer")).toBeNull();
	});

	test("renderBody state exposes expanded, toggle and childCount reactively", () => {
		const screen = render(() => (
			<Tree
				nodes={nodes}
				defaultExpanded={false}
				renderBody={(_node, _depth, state) => (
					<p data-state>
						{state.expanded ? "open" : "shut"} / {state.childCount}
						<button
							onClick={() => {
								state.toggle();
							}}
						>
							toggle from body
						</button>
					</p>
				)}
			/>
		));
		const alpha = row(screen, "a");
		const body = alpha.querySelector("[data-state]") as HTMLElement;
		expect(body.textContent).toContain("shut / 1");

		fireEvent.click(alpha.querySelector(".tree-toggle") as HTMLElement);
		expect(alpha.getAttribute("aria-expanded")).toBe("true");
		expect(alpha.querySelector('[role="group"]')).not.toBeNull();
		expect(body.textContent).toContain("open / 1");

		fireEvent.click(body.querySelector("button") as HTMLElement);
		expect(alpha.getAttribute("aria-expanded")).toBe("false");
		expect(alpha.querySelector('[role="group"]')).toBeNull();
		expect(body.textContent).toContain("shut / 1");
	});

	test("keys from links in bodies stay with the link; rows still navigate", () => {
		const screen = render(() => (
			<Tree
				nodes={nodes}
				defaultExpanded={["a"]}
				renderBody={(node) => (
					<p data-body={node.id}>
						{node.id === "a" ? (
							<>
								see <a href="#">the docs</a>
							</>
						) : (
							"leaf note"
						)}
					</p>
				)}
			/>
		));
		const link = screen.container.querySelector(".tree-body a") as HTMLAnchorElement;
		link.focus();
		fireEvent.keyDown(link, { key: "ArrowDown" });
		expect(document.activeElement).toBe(link);
		expect(document.activeElement?.getAttribute("data-tree-id")).toBeNull();

		const alpha = row(screen, "a");
		fireEvent.keyDown(alpha, { key: "ArrowDown" });
		expect(document.activeElement).toBe(row(screen, "a1"));
	});

	test("keys from the toggle button belong to the button, not the tree", () => {
		const screen = render(() => <Tree nodes={nodes} defaultExpanded={false} />);
		const alpha = row(screen, "a");
		const toggle = alpha.querySelector(".tree-toggle") as HTMLElement;
		fireEvent.keyDown(toggle, { key: "ArrowDown" });
		expect(document.activeElement).not.toBe(row(screen, "b"));
	});

	test("controlled expansion still works", () => {
		const [expanded, setExpanded] = createSignal<string[]>(["a"]);
		const screen = render(() => <Tree nodes={nodes} expanded={expanded()} onExpandedChange={setExpanded} />);
		expect(row(screen, "a1")).not.toBeNull();
		fireEvent.click(row(screen, "a").querySelector(".tree-toggle") as HTMLElement);
		expect(expanded()).toEqual([]);
		expect(row(screen, "a1")).toBeNull();
	});

	test("guides: indent and row height are CSS vars, the elbow is pinned to the header line", () => {
		const treeCss = css();
		expect(treeCss).toContain("--tree-indent: 20px;");
		expect(treeCss).toContain("--tree-row-height: 24px;");
		// Guide widths and the rail's x offset derive from --tree-indent; no hardcoded px remain.
		expect(treeCss).toContain("width: var(--tree-indent);");
		expect(treeCss).toContain("left: calc(var(--tree-indent) / 2 - 1px);");
		// The elbow (corner/tee bend) is offset by half the header-line height, not the row's middle.
		expect(treeCss.match(/--tree-elbow: calc\(var\(--tree-line-min\) \/ 2\)/g)?.length).toBe(1);
		expect(treeCss.match(/var\(--tree-elbow\)/g)?.length).toBe(2);
		expect(treeCss).toContain("--tree-line-min: var(--tree-row-height);");
		expect(treeCss).toContain("--tree-line-min: var(--tree-toggle-size);");
	});

	test("guides: the guides column and body zone share .tree-main, so rails stretch over tall rows", () => {
		const screen = render(() => (
			<Tree nodes={nodes} defaultExpanded={["a"]} renderBody={(node) => <p data-body={node.id}>body</p>} />
		));
		const main = row(screen, "a").querySelector(".tree-main") as HTMLElement;
		// Guides and the content column (header line + body) are siblings under .tree-main; with
		// align-items: stretch the rail spans the header line AND the body.
		expect(main.querySelector(":scope > .tree-guides")).not.toBeNull();
		const col = main.querySelector(":scope > .tree-col") as HTMLElement;
		expect(col.querySelector(":scope > .tree-line")).not.toBeNull();
		expect(col.querySelector(":scope > .tree-body")).not.toBeNull();
		expect(main.classList.contains("has-toggle")).toBe(true);
		// Leaf rows (no toggle) size their header line from --tree-row-height alone.
		cleanup();
		const plain = render(() => <Tree nodes={nodes} />);
		const leafMain = row(plain, "b").querySelector(".tree-main") as HTMLElement;
		expect(leafMain.classList.contains("has-toggle")).toBe(false);
	});

	test("line-height: 0 is scoped to the guide chrome, not the whole tree", () => {
		const treeCss = css();
		const treeBlock = treeCss.match(/\.tree \{[^}]*\}/)?.[0] ?? "";
		expect(treeBlock).not.toContain("line-height");
		expect(treeCss).toMatch(/\.tree-guides \{\n\tline-height: 0;\n/);
	});

	test("label names the tree root; absent, the root has no aria-label", () => {
		const named = render(() => <Tree nodes={nodes} label="Pipeline stages" />);
		expect(named.getByRole("tree", { name: "Pipeline stages" })).not.toBeNull();
		cleanup();
		const unnamed = render(() => <Tree nodes={nodes} />);
		expect(unnamed.container.querySelector('[role="tree"]')?.getAttribute("aria-label")).toBeNull();
	});

	test("itemLabel names each row concisely; a parent's name excludes its children's text", () => {
		const screen = render(() => (
			<Tree
				nodes={nodes}
				defaultExpanded={["a"]}
				itemLabel={(node, depth) => `${node.label} (depth ${String(depth)})`}
			/>
		));
		// Queried by id: nested role=group text folds into a parent's computed name (Tree #38),
		// which is exactly what itemLabel exists to prevent.
		const parent = row(screen, "a");
		expect(parent.getAttribute("aria-label")).toBe("alpha (depth 0)");
		expect(parent.getAttribute("aria-label")?.includes("alpha one")).toBe(false);
		expect(row(screen, "a1").getAttribute("aria-label")).toBe("alpha one (depth 1)");
		cleanup();
		const plain = render(() => <Tree nodes={nodes} defaultExpanded={["a"]} />);
		expect(row(plain, "a").getAttribute("aria-label")).toBeNull();
		expect(row(plain, "a1").getAttribute("aria-label")).toBeNull();
	});
});

describe("Tree empty-string ids", () => {
	// JsonTree's root is the RFC 6901 pointer "" — a falsy id must still take keyboard input.
	test("a row whose id is the empty string navigates with the arrow keys", () => {
		const root: TreeNode[] = [{ id: "", label: "root", children: [{ id: "/a", label: "a" }] }];
		const screen = render(() => <Tree nodes={root} defaultExpanded={[""]} />);
		const first = row(screen, "");
		first.focus();
		fireEvent.keyDown(first, { key: "ArrowDown" });
		expect(document.activeElement === row(screen, "/a")).toBe(true);
	});
});
