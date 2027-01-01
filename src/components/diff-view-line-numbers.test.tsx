import { afterEach, describe, expect, test } from "bun:test";
import { createSignal, flush } from "solid-js";
import { cleanup, fireEvent, render } from "../../test/solid";
import { DiffView } from "./diff-view";

afterEach(cleanup);

const BEFORE = "a\nb\nc";
const AFTER = "a\nB\nc\nd";

const fold = [
	'<button type="button" class="diff-fold-btn" aria-expanded="false">',
	'<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="icon chevron"><path d="m9 18 6-6-6-6"></path></svg>',
	'<span class="diff-fold-label">Show 1 unchanged lines</span></button></td></tr>',
].join("");

const sr = (kind: string): string => `<span class="sr-only">${kind}: </span>`;
const glyph = (mark: string): string => `<span class="diff-mark-glyph" aria-hidden="true">${mark}</span>`;

const unified142 = [
	`<tr class="diff-line-fold"><td colspan="4">${fold}`,
	`<tr class="diff-line-removed"><td class="diff-no">${sr("removed")}2</td><td class="diff-no"></td>`,
	`<td class="diff-mark">${glyph("−")}</td><td class="diff-code">b</td></tr>`,
	`<tr class="diff-line-added"><td class="diff-no">${sr("added")}</td><td class="diff-no">2</td>`,
	`<td class="diff-mark">${glyph("+")}</td><td class="diff-code">B</td></tr>`,
	`<tr class="diff-line-fold"><td colspan="4">${fold}`,
	`<tr class="diff-line-added"><td class="diff-no">${sr("added")}</td><td class="diff-no">4</td>`,
	`<td class="diff-mark">${glyph("+")}</td><td class="diff-code">d</td></tr>`,
].join("");

const added = (number: number, text: string): string =>
	[
		`<td class="diff-no diff-side-start diff-line-added">${sr("added")}${String(number)}</td>`,
		`<td class="diff-mark diff-line-added">${glyph("+")}</td><td class="diff-code diff-line-added">${text}</td></tr>`,
	].join("");

const split142 = [
	`<tr class="diff-line-fold"><td colspan="6">${fold}`,
	`<tr><td class="diff-no diff-line-removed">${sr("removed")}2</td>`,
	`<td class="diff-mark diff-line-removed">${glyph("−")}</td><td class="diff-code diff-line-removed">b</td>`,
	added(2, "B"),
	`<tr class="diff-line-fold"><td colspan="6">${fold}`,
	'<tr><td class="diff-no"></td><td class="diff-mark"></td><td class="diff-code"></td>',
	added(4, "d"),
].join("");

const view = (mode: "unified" | "split", line_numbers?: boolean) =>
	render(() => (
		<DiffView before={BEFORE} after={AFTER} label="d" context={0} copy={false} mode={mode} lineNumbers={line_numbers} />
	));

const tableOf = (screen: { container: HTMLElement }): string =>
	screen.container.querySelector("table")?.outerHTML.replace(/<!--[^>]*-->/g, "") ?? "";

const table = (mode: "unified" | "split", body: string): string =>
	`<table class="diff-view-table" data-mode="${mode}"><caption class="sr-only">d</caption><tbody>${body}</tbody></table>`;

/** Every row's text, sr-only prefixes included, as a screen reader meets it. */
const rowTexts = (screen: { container: HTMLElement }): string[] =>
	[...screen.container.querySelectorAll("tbody tr:not(.diff-line-fold)")].map((row) => row.textContent);

describe("DiffView without lineNumbers", () => {
	test("unified markup is that of 1.4.2", () => {
		expect(tableOf(view("unified"))).toBe(table("unified", unified142));
	});

	test("split markup is that of 1.4.2", () => {
		expect(tableOf(view("split"))).toBe(table("split", split142));
	});
});

describe("DiffView lineNumbers={false}", () => {
	test("unified rows are mark and code, with the prefix in the mark cell", () => {
		const screen = view("unified", false);
		expect(screen.container.querySelectorAll(".diff-no").length).toBe(0);
		expect(rowTexts(screen)).toEqual(["removed: −b", "added: +B", "added: +d"]);
		expect(screen.container.querySelector("tr.diff-line-removed .diff-mark .sr-only")?.textContent).toBe("removed: ");
		expect(screen.container.querySelector("tr.diff-line-fold td")?.getAttribute("colspan")).toBe("2");
		expect(screen.container.querySelector("table")?.getAttribute("data-line-numbers")).toBe("false");
	});

	test("split rows keep both halves, their prefixes and the divider", () => {
		const screen = view("split", false);
		expect(screen.container.querySelectorAll(".diff-no").length).toBe(0);
		expect(rowTexts(screen)).toEqual(["removed: −badded: +B", "added: +d"]);
		const rows = [...screen.container.querySelectorAll("tbody tr:not(.diff-line-fold)")];
		expect(rows.map((row) => row.querySelectorAll("td").length)).toEqual([4, 4]);
		expect(rows.map((row) => row.querySelectorAll("td").item(2).classList.contains("diff-side-start"))).toEqual([
			true,
			true,
		]);
		expect(screen.container.querySelector("tr.diff-line-fold td")?.getAttribute("colspan")).toBe("4");
	});

	test("an expanded fold reveals its lines without numbers", () => {
		const screen = view("unified", false);
		fireEvent.click(screen.container.querySelector(".diff-fold-btn") ?? screen.container);
		expect(rowTexts(screen).at(0)).toBe(" a");
		expect(screen.container.querySelectorAll(".diff-no").length).toBe(0);
	});

	test("toggling the prop redraws the columns", () => {
		const [numbered, setNumbered] = createSignal(true);
		const screen = render(() => (
			<DiffView before={BEFORE} after={AFTER} label="d" context={0} mode="split" lineNumbers={numbered()} />
		));
		setNumbered(false);
		flush();
		expect(screen.container.querySelectorAll(".diff-no").length).toBe(0);
		expect(rowTexts(screen).at(0)).toBe("removed: −badded: +B");
		setNumbered(true);
		flush();
		expect(screen.container.querySelectorAll(".diff-no").length).toBe(4);
		expect(rowTexts(screen).at(0)).toBe("removed: 2−badded: 2+B");
	});
});
