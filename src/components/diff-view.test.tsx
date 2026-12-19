import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render, waitFor } from "../../test/solid";
import { DiffView } from "./diff-view";

afterEach(cleanup);

const memoryClipboard = () => {
	const writes: string[] = [];
	return {
		writes,
		write: (text: string) => {
			writes.push(text);
			return Promise.resolve();
		},
	};
};

const PATCH = [
	"@@ -1,12 +1,12 @@",
	" one",
	" two",
	" three",
	" four",
	" five",
	" six",
	" seven",
	" eight",
	"-removed nine",
	"+added nine",
	" ten",
	" eleven",
	" twelve",
].join("\n");

const renderDiff = (props: Partial<Parameters<typeof DiffView>[0]> & { label: string }) =>
	render(() => <DiffView {...(props as Parameters<typeof DiffView>[0])} />);

const rowsOf = (screen: { container: HTMLElement }): Array<HTMLTableRowElement> => [
	...screen.container.querySelectorAll<HTMLTableRowElement>("tbody tr"),
];

const codeOf = (row: HTMLElement): string | undefined => row.querySelector(".diff-code")?.textContent;

describe("DiffView unified", () => {
	test("renders the collapsed run, tone classes, numbers and marks from a patch", () => {
		const screen = renderDiff({ patch: PATCH, label: "run diff", fileName: "pipeline.ts" });
		const root = screen.container.firstElementChild as HTMLElement;
		const rows = rowsOf(screen);
		expect(root.classList.contains("diff-view")).toBe(true);
		expect(root.classList.contains("diff-surface")).toBe(true);
		expect(screen.container.querySelector("caption")?.textContent).toBe("run diff");
		expect(rows.length).toBe(9);
		// The leading run of 8 collapses to a fold row plus its last 3 context lines.
		expect(rows.at(0)?.className).toBe("diff-line-fold");
		expect(rows.at(0)?.textContent).toContain("Show 5 unchanged lines");
		expect(codeOf(rows[1] as HTMLElement)).toBe("six");
		expect(rows.at(4)?.className).toBe("diff-line-removed");
		expect(rows.at(4)?.querySelector(".diff-mark-glyph")?.textContent).toBe("−");
		expect(rows.at(5)?.className).toBe("diff-line-added");
		expect(rows.at(5)?.querySelector(".diff-mark-glyph")?.textContent).toBe("+");
		expect(codeOf(rows[5] as HTMLElement)).toBe("added nine");
		// Numbers: the removed line shows only its old number, the added only its new one.
		expect(rows.at(4)?.textContent).toContain("9");
		expect(rows.at(5)?.textContent).toContain("9");
		// The unchanged lines keep --code-fg text and blank markers.
		expect(rows.at(2)?.querySelector(".diff-mark-glyph")?.textContent).toBe(" ");
		expect(rows[1]?.className).toBe("");
	});

	test("every changed line carries its sr-only kind prefix", () => {
		const screen = renderDiff({ patch: PATCH, label: "run diff" });
		const rows = rowsOf(screen);
		expect(rows.at(4)?.querySelector(".sr-only")?.textContent).toBe("removed: ");
		expect(rows.at(5)?.querySelector(".sr-only")?.textContent).toBe("added: ");
		expect(rows.at(1)?.querySelector(".sr-only") === null).toBe(true);
	});

	test("the header reports the counts and names the table", () => {
		const screen = renderDiff({ patch: PATCH, label: "run diff", fileName: "pipeline.ts" });
		expect(screen.container.querySelector(".diff-view-file")?.textContent).toBe("pipeline.ts");
		expect(screen.container.querySelector(".diff-view-stat-added")?.textContent).toBe("+1");
		expect(screen.container.querySelector(".diff-view-stat-removed")?.textContent).toBe("−1");
		expect(screen.container.querySelector(".diff-view-stat-added")?.hasAttribute("aria-hidden")).toBe(true);
		expect(screen.container.textContent).toContain("1 added, 1 removed");
	});

	test("a before/after pair renders the same rows as the equivalent patch", () => {
		const before = "one\ntwo\nthree\nremoved nine\nten";
		const after = "one\ntwo\nthree\nadded nine\nten";
		const screen = renderDiff({ before, after, label: "run diff" });
		const rows = rowsOf(screen);
		expect(rows.length).toBe(6);
		expect(rows.at(3)?.className).toBe("diff-line-removed");
		expect(rows.at(4)?.className).toBe("diff-line-added");
		expect(codeOf(rows[4] as HTMLElement)).toBe("added nine");
	});

	test("context={0} keeps only the changed lines, their surrounding runs fully folded", () => {
		const screen = renderDiff({ patch: PATCH, label: "run diff", context: 0 });
		const rows = rowsOf(screen);
		expect(rows.length).toBe(4);
		expect(rows.at(0)?.className).toBe("diff-line-fold");
		expect(rows.at(1)?.className).toBe("diff-line-removed");
		expect(rows.at(2)?.className).toBe("diff-line-added");
		expect(rows.at(3)?.className).toBe("diff-line-fold");
	});
});

describe("DiffView folds", () => {
	test("expanding keeps the button mounted, reveals the lines after it, and collapses back", () => {
		const screen = renderDiff({ patch: PATCH, label: "run diff" });
		const button = screen.container.querySelector<HTMLButtonElement>(".diff-fold-btn");
		expect(button?.getAttribute("aria-expanded")).toBe("false");
		const before = rowsOf(screen);

		fireEvent.click(button as HTMLButtonElement);

		const after = rowsOf(screen);
		const buttonAfter = screen.container.querySelector<HTMLButtonElement>(".diff-fold-btn");
		expect(buttonAfter).toBe(button);
		expect(buttonAfter?.getAttribute("aria-expanded")).toBe("true");
		expect(buttonAfter?.textContent).toContain("Hide 5 unchanged lines");
		expect(after.length).toBe(before.length + 5);
		// The hidden lines appear directly after the fold row, in order.
		expect(codeOf(after[1] as HTMLElement)).toBe("one");
		expect(codeOf(after[5] as HTMLElement)).toBe("five");
		expect(codeOf(after[6] as HTMLElement)).toBe("six");

		fireEvent.click(buttonAfter as HTMLButtonElement);

		expect(rowsOf(screen).length).toBe(before.length);
		expect(screen.container.querySelector(".diff-fold-btn")?.getAttribute("aria-expanded")).toBe("false");
	});

	test("each fold toggles independently", () => {
		// Two change regions separated by long unchanged runs fold separately.
		const patch = [
			"@@ -1,20 +1,20 @@",
			...Array.from({ length: 8 }, (_, i) => ` lead ${String(i)}`),
			"-old one",
			"+new one",
			...Array.from({ length: 8 }, (_, i) => ` mid ${String(i)}`),
			"-old two",
			"+new two",
			" omega",
		].join("\n");
		const screen = renderDiff({ patch, label: "run diff", context: 1 });
		const buttons = [...screen.container.querySelectorAll<HTMLButtonElement>(".diff-fold-btn")];
		expect(buttons.length).toBe(2);
		fireEvent.click(buttons[0]);
		expect(buttons[0]?.getAttribute("aria-expanded")).toBe("true");
		expect(buttons[1]?.getAttribute("aria-expanded")).toBe("false");
	});
});

describe("DiffView split", () => {
	test("pairs a removed line with the added line that replaces it", () => {
		const screen = renderDiff({ before: "a\nold\nb", after: "a\nnew\nb", label: "run diff", mode: "split" });
		const rows = rowsOf(screen);
		expect(rows.length).toBe(3);
		expect(screen.container.querySelector("table")?.getAttribute("data-mode")).toBe("split");
		const changed = rows[1] as HTMLElement;
		const cells = [...changed.querySelectorAll("td")];
		expect(cells.length).toBe(6);
		expect(cells[0]?.classList.contains("diff-line-removed")).toBe(true);
		expect(cells[2]?.textContent).toBe("old");
		expect(cells[3]?.classList.contains("diff-side-start")).toBe(true);
		expect(cells[4]?.classList.contains("diff-line-added")).toBe(true);
		expect(cells[5]?.textContent).toBe("new");
		expect(changed.querySelector(".sr-only")?.textContent).toBe("removed: ");
		expect(cells[3]?.querySelector(".sr-only")?.textContent).toBe("added: ");
	});

	test("a multi-line change region pairs removed and added lines by position", () => {
		const screen = renderDiff({
			before: "a\nold1\nold2\nb",
			after: "a\nnew1\nnew2\nb",
			label: "run diff",
			mode: "split",
		});
		const rows = rowsOf(screen);
		expect(rows.length).toBe(4);
		const texts = rows.slice(1, 3).map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent));
		expect(texts[0]?.[2]).toBe("old1");
		expect(texts[0]?.[5]).toBe("new1");
		expect(texts[1]?.[2]).toBe("old2");
		expect(texts[1]?.[5]).toBe("new2");
	});

	test("an unpaired insertion gets an empty left half", () => {
		const screen = renderDiff({ before: "a\nb", after: "a\nx\nb", label: "run diff", mode: "split" });
		const rows = rowsOf(screen);
		expect(rows.length).toBe(3);
		const inserted = rows[1] as HTMLElement;
		const cells = [...inserted.querySelectorAll("td")];
		expect(cells[0]?.textContent).toBe("");
		expect(cells[2]?.textContent).toBe("");
		expect(cells[4]?.classList.contains("diff-line-added")).toBe(true);
		expect(cells[5]?.textContent).toBe("x");
	});

	test("fold rows span the full width in split mode too", () => {
		const before = `${Array.from({ length: 8 }, (_, i) => `c${String(i)}`).join("\n")}\nold`;
		const after = `${Array.from({ length: 8 }, (_, i) => `c${String(i)}`).join("\n")}\nnew`;
		const screen = renderDiff({ before, after, label: "run diff", mode: "split" });
		const foldRow = rowsOf(screen).at(0) as HTMLElement;
		expect(foldRow.className).toBe("diff-line-fold");
		expect(foldRow.querySelector("td")?.getAttribute("colspan")).toBe("6");
		expect(foldRow.textContent).toContain("Show 5 unchanged lines");
	});
});

describe("DiffView copy", () => {
	test("copies the patch text and flashes copied", async () => {
		const clipboard = memoryClipboard();
		const screen = renderDiff({ patch: PATCH, label: "run diff", clipboard: clipboard.write, copiedDuration: 20 });
		const button = screen.getByRole("button", { name: "copy" });
		fireEvent.click(button);
		await waitFor(() => {
			expect(screen.getByRole("button", { name: "copied" })).toBeTruthy();
		});
		expect(clipboard.writes).toEqual([PATCH]);
	});

	test("a before/after diff copies a git-style body", async () => {
		const clipboard = memoryClipboard();
		const screen = renderDiff({
			before: "a\nold\nb",
			after: "a\nnew\nb",
			label: "run diff",
			clipboard: clipboard.write,
			copiedDuration: 20,
		});
		fireEvent.click(screen.getByRole("button", { name: "copy" }));
		await waitFor(() => {
			expect(screen.getByRole("button", { name: "copied" })).toBeTruthy();
		});
		expect(clipboard.writes.at(0)).toBe(" a\n-old\n+new\n b");
	});

	test("copy={false} hides the button", () => {
		const screen = renderDiff({ patch: PATCH, label: "run diff", copy: false });
		expect(screen.container.querySelector(".diff-view-copy")).toBeNull();
	});
});
