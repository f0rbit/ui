import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { Tree, type TreeNode } from "./tree";

afterEach(cleanup);

const nodes: TreeNode[] = [
	{ id: "a", label: "alpha", children: [{ id: "a1", label: "alpha one" }] },
	{ id: "b", label: "beta" },
];

const row = (screen: ReturnType<typeof render>, name: string) => screen.getByRole("treeitem", { name });

describe("Tree", () => {
	test("has one tab stop and Down/Up move between rows", () => {
		const screen = render(() => <Tree nodes={nodes} />);
		const alpha = row(screen, "alpha");
		expect(alpha.getAttribute("tabindex")).toBe("0");
		expect(row(screen, "beta").getAttribute("tabindex")).toBe("-1");

		alpha.focus();
		fireEvent.keyDown(alpha, { key: "ArrowDown" });
		const child = row(screen, "alpha one");
		expect(document.activeElement).toBe(child);
		expect(child.getAttribute("tabindex")).toBe("0");
		expect(alpha.getAttribute("tabindex")).toBe("-1");

		fireEvent.keyDown(child, { key: "ArrowUp" });
		expect(document.activeElement).toBe(alpha);
	});

	test("Left collapses then moves to the parent; Right expands then moves into the children", () => {
		const screen = render(() => <Tree nodes={nodes} />);
		const child = row(screen, "alpha one");
		fireEvent.keyDown(child, { key: "ArrowLeft" });
		const alpha = row(screen, "alpha");
		expect(document.activeElement).toBe(alpha);

		fireEvent.keyDown(alpha, { key: "ArrowLeft" });
		expect(alpha.getAttribute("aria-expanded")).toBe("false");
		expect(screen.queryByRole("treeitem", { name: "alpha one" })).toBeNull();

		fireEvent.keyDown(alpha, { key: "ArrowRight" });
		expect(alpha.getAttribute("aria-expanded")).toBe("true");
		expect(document.activeElement).toBe(alpha);

		fireEvent.keyDown(alpha, { key: "ArrowRight" });
		expect(document.activeElement).toBe(row(screen, "alpha one"));
	});

	test("a plain label is a truncatable .tree-label; a renderNode row is not wrapped in one", () => {
		const plain = render(() => <Tree nodes={nodes} />);
		expect(row(plain, "beta").querySelector(".tree-content.tree-label")?.textContent).toBe("beta");
		cleanup();
		const custom = render(() => <Tree nodes={nodes} renderNode={(node) => <b>{node.label}</b>} />);
		const content = row(custom, "beta").querySelector(".tree-content");
		expect(content?.classList.contains("tree-label")).toBe(false);
		expect(content?.querySelector("b")?.textContent).toBe("beta");
	});
});
