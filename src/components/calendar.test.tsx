import { afterEach, describe, expect, test } from "bun:test";
import { createSignal } from "solid-js";
import { cleanup, fireEvent, flush, render } from "../../test/solid";
import { Calendar } from "./calendar";

afterEach(cleanup);

const TODAY = "2026-12-14";

const grid = (container: HTMLElement): HTMLDivElement =>
	container.querySelector<HTMLDivElement>('[role="grid"]') as HTMLDivElement;

const rows = (container: HTMLElement) => container.querySelectorAll<HTMLDivElement>('[role="row"]');

const dayButton = (container: HTMLElement, iso: string): HTMLButtonElement =>
	container.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`) as HTMLButtonElement;

const navButton = (container: HTMLElement, label: string): HTMLButtonElement =>
	container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`) as HTMLButtonElement;

describe("Calendar", () => {
	test("renders the month's own weeks (5 for Dec 2026) plus the weekday row", () => {
		const screen = render(() => <Calendar value="2026-12-18" today={TODAY} />);
		expect(rows(screen.container).length).toBe(6);
		expect(screen.container.querySelectorAll('[role="gridcell"]').length).toBe(35);
		expect(screen.container.querySelectorAll('[role="columnheader"]').length).toBe(7);
	});

	test("4 and 6 row months render their own row counts", () => {
		const feb = render(() => <Calendar value="2027-02-18" today={TODAY} />);
		expect(feb.container.querySelectorAll('[role="gridcell"]').length).toBe(28);
		feb.unmount();

		const aug = render(() => <Calendar value="2026-08-18" today={TODAY} />);
		expect(aug.container.querySelectorAll('[role="gridcell"]').length).toBe(42);
	});

	test("outside-month days are real, selectable cells styled as out", () => {
		const screen = render(() => <Calendar value="2026-12-18" today={TODAY} />);
		const outside = Array.from(screen.container.querySelectorAll<HTMLButtonElement>("button.out"));
		// Nov 30 leads the first row; Jan 1–3 trail the last one.
		expect(outside.length).toBe(4);
		expect(outside.at(0)?.getAttribute("data-date")).toBe("2026-11-30");
		expect(outside.at(-1)?.getAttribute("data-date")).toBe("2027-01-03");

		const picked: string[] = [];
		const screen2 = render(() => <Calendar value="2026-12-18" today={TODAY} onChange={(iso) => picked.push(iso)} />);
		fireEvent.click(dayButton(screen2.container, "2026-11-30"));
		expect(picked).toEqual(["2026-11-30"]);
	});

	test("today carries the marker class; the selected cell is aria-selected and the roving tab stop", () => {
		const screen = render(() => <Calendar value="2026-12-18" today={TODAY} />);
		expect(dayButton(screen.container, "2026-12-14").classList.contains("today")).toBe(true);

		const selected = screen.container.querySelector('[role="gridcell"][aria-selected="true"]');
		expect(dayButton(screen.container, "2026-12-18").parentElement === selected).toBe(true);
		expect(dayButton(screen.container, "2026-12-18").tabIndex).toBe(0);
		expect(dayButton(screen.container, "2026-12-19").tabIndex).toBe(-1);
	});

	test("click selects and reports the date", () => {
		const picked: string[] = [];
		const screen = render(() => <Calendar value="2026-12-18" today={TODAY} onChange={(iso) => picked.push(iso)} />);
		fireEvent.click(dayButton(screen.container, "2026-12-21"));
		expect(picked).toEqual(["2026-12-21"]);
	});

	test("the visible month follows an external value change", () => {
		const [value, setValue] = createSignal<string | null>("2026-12-18");
		const screen = render(() => <Calendar value={value()} today={TODAY} />);
		expect(screen.container.textContent).toContain("December 2026");

		setValue("2027-03-05");
		flush();
		expect(screen.container.textContent).toContain("March 2027");
		const selected = screen.container.querySelector('[role="gridcell"][aria-selected="true"]');
		expect(dayButton(screen.container, "2027-03-05").parentElement === selected).toBe(true);
	});

	test("an internal page holds until the next external value change", () => {
		const [value, setValue] = createSignal<string | null>("2026-12-18");
		const screen = render(() => <Calendar value={value()} today={TODAY} />);
		fireEvent.click(navButton(screen.container, "Next month"));
		expect(screen.container.textContent).toContain("January 2027");

		// Paging back does not get undone by the unchanged external value.
		fireEvent.click(navButton(screen.container, "Previous month"));
		expect(screen.container.textContent).toContain("December 2026");

		// The next external value change re-centres.
		setValue("2027-02-01");
		flush();
		expect(screen.container.textContent).toContain("February 2027");
	});

	test("disabled dates are aria-disabled, not clickable, and skipped by arrows", () => {
		const picked: string[] = [];
		const screen = render(() => (
			<Calendar
				value="2026-12-18"
				today={TODAY}
				isDateDisabled={(iso) => iso === "2026-12-19"}
				onChange={(iso) => picked.push(iso)}
			/>
		));
		expect(dayButton(screen.container, "2026-12-19").getAttribute("aria-disabled")).toBe("true");

		fireEvent.click(dayButton(screen.container, "2026-12-19"));
		expect(picked).toEqual([]);

		fireEvent.keyDown(grid(screen.container), { key: "ArrowRight" });
		expect(document.activeElement?.getAttribute("data-date")).toBe("2026-12-20");
	});

	test("arrow keys move focus by one day and seven days", () => {
		const screen = render(() => <Calendar value="2026-12-18" today={TODAY} />);
		const gridEl = grid(screen.container);
		fireEvent.keyDown(gridEl, { key: "ArrowRight" });
		expect(document.activeElement?.getAttribute("data-date")).toBe("2026-12-19");

		fireEvent.keyDown(gridEl, { key: "ArrowUp" });
		expect(document.activeElement?.getAttribute("data-date")).toBe("2026-12-12");
	});

	test("Home and End jump to the start and end of the week", () => {
		const screen = render(() => <Calendar value="2026-12-18" today={TODAY} />);
		const gridEl = grid(screen.container);
		fireEvent.keyDown(gridEl, { key: "Home" });
		expect(document.activeElement?.getAttribute("data-date")).toBe("2026-12-14");

		fireEvent.keyDown(gridEl, { key: "End" });
		expect(document.activeElement?.getAttribute("data-date")).toBe("2026-12-20");
	});

	test("PageUp/PageDown change the month, Shift+PageUp/PageDown the year", () => {
		const screen = render(() => <Calendar value="2026-12-18" today={TODAY} />);
		const gridEl = grid(screen.container);
		fireEvent.keyDown(gridEl, { key: "PageDown" });
		expect(screen.container.textContent).toContain("January 2027");
		expect(document.activeElement?.getAttribute("data-date")).toBe("2027-01-18");

		fireEvent.keyDown(gridEl, { key: "PageDown", shiftKey: true });
		expect(screen.container.textContent).toContain("January 2028");

		fireEvent.keyDown(gridEl, { key: "PageUp", shiftKey: true });
		fireEvent.keyDown(gridEl, { key: "PageUp" });
		expect(screen.container.textContent).toContain("December 2026");
		expect(document.activeElement?.getAttribute("data-date")).toBe("2026-12-18");
	});

	test("ArrowDown from the last row lands on the same date in the next month's grid", () => {
		const screen = render(() => <Calendar value="2026-12-27" today={TODAY} />);
		fireEvent.keyDown(grid(screen.container), { key: "ArrowDown" });
		expect(screen.container.textContent).toContain("January 2027");
		expect(document.activeElement?.getAttribute("data-date")).toBe("2027-01-03");
	});

	test("min/max clamp keyboard movement and selection", () => {
		const picked: string[] = [];
		const screen = render(() => (
			<Calendar
				value="2026-12-10"
				today={TODAY}
				min="2026-12-10"
				max="2026-12-20"
				onChange={(iso) => picked.push(iso)}
			/>
		));
		const start = dayButton(screen.container, "2026-12-10");
		start.focus();
		fireEvent.keyDown(grid(screen.container), { key: "ArrowLeft" });
		expect(document.activeElement).toBe(start);

		fireEvent.click(dayButton(screen.container, "2026-12-25"));
		expect(picked).toEqual([]);
		expect(dayButton(screen.container, "2026-12-25").getAttribute("aria-disabled")).toBe("true");
	});

	test("weekStartsOn 0 starts the week on Sunday", () => {
		const screen = render(() => <Calendar value="2026-12-18" today={TODAY} weekStartsOn={0} />);
		expect(rows(screen.container).length).toBe(6);
		expect(screen.container.querySelector('[role="columnheader"]')?.getAttribute("aria-label")).toBe("Sunday");
	});
});
