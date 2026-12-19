import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "../../test/solid";
import { CalendarHeatmap } from "./calendar-heatmap";

afterEach(cleanup);

const VALUES: Record<string, number> = {
	"2026-03-01": 1,
	"2026-03-05": 3,
	"2026-03-10": 7,
	"2026-03-12": 12,
};

const grid = (container: HTMLElement): HTMLElement =>
	container.querySelector<HTMLElement>('[role="grid"]') as HTMLElement;

const cell = (container: HTMLElement, iso: string): HTMLButtonElement =>
	container.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`) as HTMLButtonElement;

const readout = (container: HTMLElement): string =>
	(container.querySelector(".calendar-heatmap-readout")?.textContent ?? "").trim();

const renderHeat = (extra: Record<string, unknown> = {}) => {
	const props = { label: "runs", start: "2026-03-01", end: "2026-03-12", values: VALUES, ...extra };
	const screen = render(() => <CalendarHeatmap {...props} />);
	return { screen, container: screen.container };
};

describe("CalendarHeatmap", () => {
	test("Monday-first columns (the default) pad the range with voids", () => {
		// 2026-03-01 is a Sunday: Monday-first columns run Feb 23 – Mar 15.
		const { container } = renderHeat();
		expect(container.querySelectorAll('[role="row"]').length).toBe(7);
		expect(cell(container, "2026-02-23").classList.contains("calendar-heatmap-void")).toBe(true);
		expect(cell(container, "2026-02-22")).toBeNull();
		expect(cell(container, "2026-03-01").classList.contains("calendar-heatmap-void")).toBe(false);
		expect(cell(container, "2026-03-15").classList.contains("calendar-heatmap-void")).toBe(true);
		expect(cell(container, "2026-03-16")).toBeNull();
		expect(container.querySelectorAll('[role="gridcell"]').length).toBe(21);
	});

	test("week_starts_on 0 (Sunday) shifts the padding", () => {
		const { container } = renderHeat({ weekStartsOn: 0 });
		expect(cell(container, "2026-02-22")).toBeNull();
		expect(cell(container, "2026-03-01").classList.contains("calendar-heatmap-void")).toBe(false);
		expect(cell(container, "2026-03-14").classList.contains("calendar-heatmap-void")).toBe(true);
		expect(container.querySelectorAll('[role="gridcell"]').length).toBe(14);
	});

	test("a leap year keeps 29 February in the grid", () => {
		const screen = render(() => (
			<CalendarHeatmap label="runs" start="2028-02-27" end="2028-02-29" values={{}} weekStartsOn={1} />
		));
		expect(cell(screen.container, "2028-02-29")).not.toBeNull();
		expect(cell(screen.container, "2028-03-05")).not.toBeNull();
	});

	test("levels follow the quantile thresholds of the non-zero values", () => {
		const { container } = renderHeat();
		// Non-zero values 1, 3, 7, 12 → floor-method quantiles [3, 7]; 0/missing is the empty level.
		expect(cell(container, "2026-03-01").classList.contains("calendar-heatmap-l1")).toBe(true);
		expect(cell(container, "2026-03-05").classList.contains("calendar-heatmap-l2")).toBe(true);
		expect(cell(container, "2026-03-10").classList.contains("calendar-heatmap-l3")).toBe(true);
		expect(cell(container, "2026-03-12").classList.contains("calendar-heatmap-l4")).toBe(true);
		expect(cell(container, "2026-03-02").classList.contains("calendar-heatmap-l0")).toBe(true);
	});

	test("explicit thresholds override the quantiles", () => {
		const { container } = renderHeat({ thresholds: [5] });
		expect(cell(container, "2026-03-05").classList.contains("calendar-heatmap-l1")).toBe(true);
		expect(cell(container, "2026-03-10").classList.contains("calendar-heatmap-l2")).toBe(true);
	});

	test("cells are labelled 'value on date' and the roving tab stop starts on the end", () => {
		const { container } = renderHeat();
		expect(cell(container, "2026-03-10").getAttribute("aria-label")).toBe("7 runs on Tuesday, March 10, 2026");
		expect(cell(container, "2026-03-02").getAttribute("aria-label")).toBe("No runs on Monday, March 2, 2026");
		expect(cell(container, "2026-03-12").tabIndex).toBe(0);
		expect(cell(container, "2026-03-01").tabIndex).toBe(-1);
		expect(readout(container)).toContain("12 runs on Thursday, March 12, 2026");
	});

	test("formatValue replaces the default value text", () => {
		const { container } = renderHeat({
			formatValue: (value: number) => (value === 0 ? "quiet" : `${String(value)} builds`),
		});
		expect(cell(container, "2026-03-10").getAttribute("aria-label")).toBe("7 builds on Tuesday, March 10, 2026");
		expect(readout(container)).toContain("12 builds");
	});

	test("arrow keys move the tab stop one day / one week, clamped to the range", () => {
		const { container } = renderHeat();
		fireEvent.keyDown(grid(container), { key: "ArrowRight" });
		// The end is the range edge: ArrowRight stays put.
		expect(cell(container, "2026-03-12").tabIndex).toBe(0);
		fireEvent.keyDown(grid(container), { key: "ArrowUp" });
		// Seven days back from 2026-03-12 is 2026-03-05, inside the range.
		expect(cell(container, "2026-03-05").tabIndex).toBe(0);
		fireEvent.keyDown(grid(container), { key: "PageDown" });
		// Four weeks past 2026-03-05 clamps back to the end.
		expect(cell(container, "2026-03-12").tabIndex).toBe(0);
	});

	test("Home jumps to the week's start, End back to the clamped end; the readout follows focus", () => {
		const { container } = renderHeat();
		fireEvent.keyDown(grid(container), { key: "Home" });
		expect(cell(container, "2026-03-09").tabIndex).toBe(0);
		expect(readout(container)).toContain("No runs on Monday, March 9, 2026");
		fireEvent.keyDown(grid(container), { key: "End" });
		expect(cell(container, "2026-03-12").tabIndex).toBe(0);
	});

	test("hover drives the readout and leaving returns to the focused day", () => {
		const { container } = renderHeat();
		fireEvent.mouseEnter(cell(container, "2026-03-10"));
		expect(readout(container)).toContain("7 runs on Tuesday, March 10, 2026");
		fireEvent.mouseLeave(cell(container, "2026-03-10"));
		expect(readout(container)).toContain("12 runs on Thursday, March 12, 2026");
	});

	test("clicking a day reports onSelect and moves the tab stop", () => {
		const picked: string[] = [];
		const { container } = renderHeat({ onSelect: (iso: string) => picked.push(iso) });
		fireEvent.click(cell(container, "2026-03-05"));
		expect(picked).toEqual(["2026-03-05"]);
		expect(cell(container, "2026-03-05").tabIndex).toBe(0);
	});
});
