import { afterEach, describe, expect, test } from "bun:test";
import { flush } from "solid-js";
import { cleanup, fireEvent, render } from "../../test/solid";
import { JsonTree } from "./json-tree";

afterEach(cleanup);

const toggle =
	'<button class="btn btn-ghost btn-sm btn-icon tree-toggle" tabindex="-1" aria-label="Collapse"><span class="btn-label"><svg viewBox="0 0 24 24" width="0.75em" height="0.75em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="icon chevron active"><path d="m9 18 6-6-6-6"></path></svg></span></button>';

const key = (name: string): string =>
	`<span class="json-tree-key">${name}<span class="json-tree-key-colon">:</span></span>`;

const MARKUP_1_4_2 = [
	'<div class="tree json-tree" role="tree" aria-label="j">',
	'<div class="tree-node" role="treeitem" aria-level="1" aria-expanded="true" aria-setsize="1" aria-posinset="1" aria-label="root, object, 1 keys" tabindex="0" data-tree-id="">',
	'<div class="tree-main has-toggle"><div class="tree-guides"></div><div class="tree-col"><div class="tree-line">',
	toggle,
	`<span class="tree-content">${key("root")}<span class="json-tree-preview" aria-hidden="true">{hash: "abc"}</span></span></div></div></div>`,
	'<div role="group">',
	'<div class="tree-node" role="treeitem" aria-level="2" aria-setsize="1" aria-posinset="1" aria-label="hash: abc" tabindex="-1" data-tree-id="/hash">',
	'<div class="tree-main"><div class="tree-guides"><span class="tree-guide-empty"></span><span class="tree-guide-corner"></span></div>',
	'<div class="tree-col"><div class="tree-line"><span class="tree-toggle-spacer" aria-hidden="true"></span>',
	`<span class="tree-content">${key("hash")}<span class="json-tree-value json-tree-string">"abc"</span></span></div></div></div></div></div></div></div>`,
].join("");

const markupOf = (container: HTMLElement): string => container.innerHTML.replace(/<!--[^>]*-->/g, "");

const tree = (wrap?: boolean) => render(() => <JsonTree value={{ hash: "abc" }} label="j" copy={false} wrap={wrap} />);

describe("JsonTree wrap", () => {
	test("off by default, with the markup of 1.4.2", () => {
		expect(markupOf(tree().container)).toBe(MARKUP_1_4_2);
		cleanup();
		expect(markupOf(tree(false).container)).toBe(MARKUP_1_4_2);
	});

	test("on, it marks the tree root and changes nothing else", () => {
		expect(markupOf(tree(true).container)).toBe(
			MARKUP_1_4_2.replace('aria-label="j">', 'aria-label="j" data-wrap="">'),
		);
	});

	test("keyboard movement and row focus are unchanged", () => {
		const screen = tree(true);
		const rows = [...screen.container.querySelectorAll<HTMLElement>('[role="treeitem"]')];
		rows.at(0)?.focus();
		flush();
		fireEvent.keyDown(rows.at(0) ?? screen.container, { key: "ArrowDown" });
		expect(document.activeElement?.getAttribute("data-tree-id")).toBe("/hash");
		expect(rows.map((row) => row.tabIndex)).toEqual([-1, 0]);
	});
});
