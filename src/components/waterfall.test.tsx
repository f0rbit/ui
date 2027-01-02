import { afterEach, describe, expect, test } from "bun:test";
import { createSignal, flush } from "solid-js";
import { cleanup, fireEvent, render } from "../../test/solid";
import { Waterfall, type WaterfallSpan } from "./waterfall";

afterEach(cleanup);

/** The plan's run fixture (the demo trace on a 0–1200 ms axis). */
const SPANS: WaterfallSpan[] = [
	{
		id: "root",
		label: "POST /runs",
		start: 0,
		duration: 920,
		children: [
			{ id: "grants", label: "grants.check", start: 12, duration: 64 },
			{
				id: "corpus",
				label: "corpus.upload",
				start: 80,
				duration: 310,
				children: [
					{ id: "r2", label: "r2.put", start: 96, duration: 140 },
					{ id: "d1", label: "d1.insert", start: 240, duration: 136 },
				],
			},
			{ id: "vault", label: "vault.messages", start: 400, duration: 470, tone: "error" },
			{ id: "pulse", label: "pulse.emit", start: 880, duration: 30 },
		],
	},
];

const styleOf = (element: Element | null): string => (element?.getAttribute("style") ?? "").replace(/\s+/g, "");

/** A missing element falls back to the container, so the assertion that follows fails with a clear diff. */
const root = (screen: { container: HTMLElement }): HTMLElement => {
	const el = screen.container.firstElementChild;
	return el instanceof HTMLElement ? el : screen.container;
};

const row = (screen: { container: HTMLElement }, id: string): HTMLElement =>
	screen.container.querySelector<HTMLElement>(`tr[data-waterfall-id="${id}"]`) ?? screen.container;

const lane = (screen: { container: HTMLElement }, id: string): HTMLElement =>
	row(screen, id).querySelector<HTMLElement>(".waterfall-lane") ?? screen.container;

const active = (screen: { container: HTMLElement }): HTMLElement => {
	const el = document.activeElement;
	return el instanceof HTMLElement ? el : screen.container;
};

/** The lane minimum a one-span run of this length asks for, in characters. */
const axisChars = (duration: number) => {
	const screen = render(() => <Waterfall spans={[{ id: "a", label: "a", start: 0, duration }]} label="t" />);
	const cell = screen.container.querySelector<HTMLElement>(".waterfall-axis-cell");
	return cell?.style.getPropertyValue("--waterfall-axis-chars");
};

describe("Waterfall rendering", () => {
	test("renders an APG treegrid with flat rows carrying level/posinset/setsize/expanded", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" expanded={["root"]} />);
		const table = screen.container.querySelector("table");
		expect(table?.getAttribute("role")).toBe("treegrid");
		expect(table?.getAttribute("aria-label")).toBe("run trace");
		expect(screen.container.querySelector('[role="rowgroup"]')).not.toBeNull();
		const rootRow = row(screen, "root");
		expect([
			rootRow.getAttribute("aria-level"),
			rootRow.getAttribute("aria-posinset"),
			rootRow.getAttribute("aria-setsize"),
		]).toEqual(["1", "1", "1"]);
		expect(rootRow.getAttribute("aria-expanded")).toBe("true");
		expect(rootRow.getAttribute("role")).toBe("row");
		// Flat rows: no nested role="group" anywhere (the treegrid differs from Tree).
		expect(screen.container.querySelector('[role="group"]')).toBeNull();
		const vault = row(screen, "vault");
		expect(vault.getAttribute("aria-level")).toBe("2");
		expect(vault.querySelector("[role=rowheader]")).not.toBeNull();
		// aria-selected is false when nothing is selected, and present on every row.
		expect(vault.getAttribute("aria-selected")).toBe("false");
	});

	test("bars carry the spanPercent geometry as inline CSS vars, from SSR too", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" expanded={["root", "corpus"]} />);
		const vaultBar = lane(screen, "vault").querySelector(".waterfall-bar");
		expect(styleOf(vaultBar)).toContain("--waterfall-start:43.4783%");
		expect(styleOf(vaultBar)).toContain("--waterfall-size:51.087%");
		expect(vaultBar?.getAttribute("data-tone")).toBe("error");
		const vaultDur = lane(screen, "vault").querySelector(".waterfall-dur");
		expect(vaultDur?.textContent).toBe("470 ms");
		expect(styleOf(vaultDur)).toContain("--waterfall-end:94.5652%");
		// A default (untone) bar has no data-tone; the CSS gives it the accent tint.
		expect(row(screen, "root").querySelector(".waterfall-bar")?.getAttribute("data-tone")).toBeNull();
	});

	test("the bar gridcell is labelled with start and duration", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" expanded={["root"]} />);
		expect(lane(screen, "vault").getAttribute("aria-label")).toBe("starts at 400 ms, lasts 470 ms");
		expect(lane(screen, "vault").getAttribute("aria-description")).toBe("error");
	});

	test("a span fully outside the range renders no bar and labels the lane outside", () => {
		const screen = render(() => (
			<Waterfall
				spans={[
					{ id: "in", label: "in", start: 10, duration: 100 },
					{ id: "out", label: "out", start: 5000, duration: 100 },
				]}
				label="trace"
				range={[0, 1000]}
			/>
		));
		expect(lane(screen, "in").querySelector(".waterfall-bar")).not.toBeNull();
		expect(lane(screen, "out").querySelector(".waterfall-bar")).toBeNull();
		expect(lane(screen, "out").querySelector(".waterfall-bar-void")).not.toBeNull();
		expect(lane(screen, "out").getAttribute("aria-label")).toBe("out: outside the visible range");
	});

	test("zooming the range re-derives the geometry and clips to the edges", () => {
		const [range, setRange] = createSignal<[number, number] | undefined>(undefined);
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" expanded={["root"]} range={range()} />);
		const rootBar = lane(screen, "root").querySelector(".waterfall-bar");
		// The default range IS the span's extent: the bar covers it fully.
		expect(styleOf(rootBar)).toContain("--waterfall-size:100%");
		setRange([300, 900]);
		flush();
		expect(styleOf(lane(screen, "root").querySelector(".waterfall-bar"))).toContain("--waterfall-start:0%");
		expect(styleOf(lane(screen, "root").querySelector(".waterfall-bar"))).toContain("--waterfall-size:100%");
		expect(styleOf(lane(screen, "pulse").querySelector(".waterfall-bar"))).toContain("--waterfall-start:96.6667%");
	});

	test("the header axis renders the duration ticks through TimeAxis", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" />);
		const axis = screen.container.querySelector(".waterfall-axis-cell .time-axis");
		expect(axis?.getAttribute("aria-hidden")).toBe("true");
		const labels = [...screen.container.querySelectorAll(".waterfall-axis-cell .time-axis-label")].map(
			(el) => el.textContent,
		);
		// durationTicks(defaultRange, 5) on 0–920: 250 steps between the true edges.
		expect(labels).toEqual(["0 ms", "250 ms", "500 ms", "750 ms", "920 ms"]);
	});

	test("the axis ends where the run ends, and labels crowding an edge label hide", () => {
		const screen = render(() => <Waterfall spans={[{ id: "a", label: "a", start: 0, duration: 5000 }]} label="t" />);
		const ticks = [...screen.container.querySelectorAll(".waterfall-axis-cell .time-axis-tick")];
		expect(ticks.map((tick) => tick.textContent)).toEqual(["0 ms", "1.5 s", "3 s", "4.5 s", "5 s"]);
		expect(ticks.filter((tick) => tick.hasAttribute("data-hidden")).map((tick) => tick.textContent)).toEqual(["4.5 s"]);
	});

	test("an inner label with room beside the end label stays", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="t" range={[0, 1200]} />);
		expect(screen.container.querySelectorAll(".waterfall-axis-cell [data-hidden]")).toHaveLength(0);
	});

	test("the lane asks for more room only when the edge labels need it", () => {
		expect(axisChars(5000)).toBe("");
		// "0 ms" + "1 m 30 s" and a gap
		expect(axisChars(90_000)).toBe("13");
	});

	test("marks draw a hairline in every lane and their labels only in the header", () => {
		const screen = render(() => (
			<Waterfall spans={SPANS} label="run trace" expanded={["root"]} marks={[{ time: 500, label: "p95" }]} />
		));
		const headMark = screen.container.querySelector(".waterfall-marks .waterfall-mark");
		expect(headMark?.textContent).toBe("p95");
		expect(styleOf(headMark)).toContain("--waterfall-mark:54.3478%");
		// Five visible rows, five lane hairlines, no label text in the lanes.
		const laneMarks = [...screen.container.querySelectorAll(".waterfall-lane .waterfall-mark")];
		expect(laneMarks).toHaveLength(5);
		expect(laneMarks.every((mark) => mark.textContent === "")).toBe(true);
	});

	test("empty spans render the empty state instead of a treegrid", () => {
		const screen = render(() => <Waterfall spans={[]} label="run trace" />);
		expect(screen.container.querySelector('[role="treegrid"]')).toBeNull();
		expect(screen.container.querySelector(".waterfall-empty")?.textContent).toBe("No spans");
	});

	test("columns render between the rowheader and the lane", () => {
		const counted: WaterfallSpan<{ attempts: number }>[] = [
			{ id: "root", label: "POST /runs", start: 0, duration: 920, data: { attempts: 2 } },
		];
		const screen = render(() => (
			<Waterfall
				spans={counted}
				label="run trace"
				columns={[
					{ key: "attempts", header: "attempts", render: (span) => <span>{String(span.data?.attempts ?? 0)}</span> },
				]}
			/>
		));
		expect(screen.container.querySelectorAll(".waterfall-col-head")).toHaveLength(1);
		expect(screen.container.querySelector(".waterfall-col")?.textContent).toBe("2");
	});
});

describe("Waterfall selection", () => {
	test("clicking a row selects it and clicking again clears", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" expanded={["root"]} />);
		fireEvent.click(row(screen, "vault"));
		expect(row(screen, "vault").getAttribute("aria-selected")).toBe("true");
		fireEvent.click(row(screen, "vault"));
		expect(row(screen, "vault").getAttribute("aria-selected")).toBe("false");
	});

	test("a controlled selection follows the prop and reports clicks", () => {
		const seen: Array<string | null> = [];
		const screen = render(() => (
			<Waterfall
				spans={SPANS}
				label="run trace"
				expanded={["root"]}
				selected="vault"
				onSelectedChange={(id) => seen.push(id)}
			/>
		));
		expect(row(screen, "vault").getAttribute("aria-selected")).toBe("true");
		fireEvent.click(row(screen, "root"));
		expect(seen).toEqual(["root"]);
		expect(row(screen, "vault").getAttribute("aria-selected")).toBe("true");
	});

	test("Space on the focused row toggles the selection", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" expanded={["root"]} />);
		fireEvent.keyDown(row(screen, "root"), { key: " " });
		expect(row(screen, "root").getAttribute("aria-selected")).toBe("true");
		fireEvent.keyDown(row(screen, "root"), { key: "Enter" });
		expect(row(screen, "root").getAttribute("aria-selected")).toBe("false");
	});
});

describe("Waterfall keyboard (APG treegrid)", () => {
	test("the first row holds the single tab stop", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" />);
		const tabstops = [...screen.container.querySelectorAll('[tabindex="0"]')];
		expect(tabstops).toHaveLength(1);
		expect(tabstops.at(0)?.getAttribute("data-waterfall-id")).toBe("root");
	});

	test("rows → cells: Right on an expanded row focuses the rowheader cell, Left collapses back to the row", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" />);
		const rootRow = row(screen, "root");
		expect(rootRow.tabIndex).toBe(0);
		fireEvent.keyDown(rootRow, { key: "ArrowRight" });
		const rootNow = row(screen, "root");
		const rh = rootNow.querySelector<HTMLElement>(".waterfall-rh");
		expect(document.activeElement?.getAttribute("data-waterfall-cell")).toBe("0");
		expect(rh?.tabIndex).toBe(0);
		expect(rootNow.tabIndex).toBe(-1);
		// Left from the rowheader collapses the expanded root and returns to the row.
		fireEvent.keyDown(rh as HTMLElement, { key: "ArrowLeft" });
		const rootBack = row(screen, "root");
		expect(rootBack.getAttribute("aria-expanded")).toBe("false");
		expect(document.activeElement?.getAttribute("data-waterfall-id")).toBe("root");
		expect(rootBack.tabIndex).toBe(0);
	});

	test("Right again walks into the lane cell and Escape returns to the row", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" />);
		fireEvent.keyDown(row(screen, "root"), { key: "ArrowRight" });
		expect(document.activeElement?.getAttribute("data-waterfall-cell")).toBe("0");
		// With no columns the lane is cell 1 and the last cell; a further Right stays.
		fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowRight" });
		expect(document.activeElement?.getAttribute("data-waterfall-cell")).toBe("1");
		fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowRight" });
		expect(document.activeElement?.getAttribute("data-waterfall-cell")).toBe("1");
		fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Escape" });
		expect(document.activeElement?.getAttribute("data-waterfall-id")).toBe("root");
	});

	test("ArrowRight expands a collapsed branch; Left collapses and a deeper Left moves to the parent", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" defaultExpanded={false} />);
		const rootRow = row(screen, "root");
		expect(rootRow.getAttribute("aria-expanded")).toBe("false");
		fireEvent.keyDown(rootRow, { key: "ArrowRight" });
		const expanded = row(screen, "root");
		expect(expanded.getAttribute("aria-expanded")).toBe("true");
		fireEvent.keyDown(expanded, { key: "ArrowDown" });
		expect(document.activeElement?.getAttribute("data-waterfall-id")).toBe("grants");
		// grants is a leaf: Left moves to its parent.
		fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowLeft" });
		expect(document.activeElement?.getAttribute("data-waterfall-id")).toBe("root");
		// Left again collapses the focused parent.
		fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowLeft" });
		expect(row(screen, "root").getAttribute("aria-expanded")).toBe("false");
		expect(document.activeElement?.getAttribute("data-waterfall-id")).toBe("root");
	});

	test("typeahead moves to the next row whose label starts with the typed character", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" expanded={["root", "corpus"]} />);
		fireEvent.keyDown(row(screen, "root"), { key: "v" });
		expect(active(screen).getAttribute("data-waterfall-id")).toBe("vault");
		fireEvent.keyDown(active(screen), { key: "p" });
		expect(active(screen).getAttribute("data-waterfall-id")).toBe("pulse");
	});

	test("PageDown/PageUp move a page of rows; Home/End and Ctrl+Home/Ctrl+End jump to the ends", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" expanded={["root", "corpus"]} />);
		fireEvent.keyDown(row(screen, "root"), { key: "PageDown" });
		// 7 visible rows; a page from the first lands on the last row.
		expect(active(screen).getAttribute("data-waterfall-id")).toBe("pulse");
		fireEvent.keyDown(active(screen), { key: "PageUp" });
		expect(active(screen).getAttribute("data-waterfall-id")).toBe("root");
		fireEvent.keyDown(active(screen), { key: "End" });
		expect(active(screen).getAttribute("data-waterfall-id")).toBe("pulse");
		fireEvent.keyDown(active(screen), { key: "Home" });
		expect(active(screen).getAttribute("data-waterfall-id")).toBe("root");
		fireEvent.keyDown(active(screen), { key: "End", ctrlKey: true });
		expect(active(screen).getAttribute("data-waterfall-id")).toBe("pulse");
	});

	test("in a cell, Home/End walk the row's cells and Ctrl+Home/End jump rows keeping the cell", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" expanded={["root", "corpus"]} />);
		fireEvent.keyDown(row(screen, "root"), { key: "ArrowRight" });
		fireEvent.keyDown(active(screen), { key: "End" });
		expect(active(screen).getAttribute("data-waterfall-cell")).toBe("1");
		fireEvent.keyDown(active(screen), { key: "End", ctrlKey: true });
		expect(
			active(screen).getAttribute("data-waterfall-id") ??
				active(screen).closest("tr")?.getAttribute("data-waterfall-id"),
		).toBe("pulse");
		expect(active(screen).getAttribute("data-waterfall-cell")).toBe("1");
		fireEvent.keyDown(active(screen), { key: "Home", ctrlKey: true });
		expect(active(screen).closest("tr")?.getAttribute("data-waterfall-id")).toBe("root");
		fireEvent.keyDown(active(screen), { key: "Home" });
		expect(active(screen).getAttribute("data-waterfall-cell")).toBe("0");
	});

	test("Down/Up inside a cell keep the cell position across rows", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" expanded={["root"]} />);
		fireEvent.keyDown(row(screen, "root"), { key: "ArrowRight" });
		fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowDown" });
		expect(document.activeElement?.getAttribute("data-waterfall-cell")).toBe("0");
		expect(document.activeElement?.closest("tr")?.getAttribute("data-waterfall-id")).toBe("grants");
	});

	test("keys from the toggle button never navigate the grid", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" defaultExpanded={false} />);
		const toggle = row(screen, "root").querySelector(".waterfall-toggle");
		fireEvent.keyDown(toggle as HTMLElement, { key: "ArrowRight" });
		expect(row(screen, "root").getAttribute("aria-expanded")).toBe("false");
	});
});

const many = (count: number): WaterfallSpan[] =>
	Array.from({ length: count }, (_, i) => ({
		id: `s${String(i)}`,
		label: `span ${String(i)}`,
		start: i * 10,
		duration: 10,
	}));

describe("Waterfall virtual mode", () => {
	test("manual scrolling keeps one rendered tab stop when the cursor leaves the window", () => {
		const screen = render(() => <Waterfall spans={many(40)} label="trace" virtual={{ height: 60, rowHeight: 20 }} />);
		const scroller = screen.getByRole("treegrid").parentElement ?? screen.container;
		scroller.scrollTop = 400;
		fireEvent.scroll(scroller);
		expect([...scroller.querySelectorAll<HTMLElement>("[tabindex]")].filter((el) => el.tabIndex === 0)).toHaveLength(1);
	});

	test("renders the first window with spacer rows and aria-rowcount", () => {
		const screen = render(() => <Waterfall spans={many(40)} label="trace" virtual={{ height: 60, rowHeight: 20 }} />);
		expect(root(screen).getAttribute("data-virtual")).toBe("true");
		expect(root(screen).getAttribute("class")).toBe("waterfall");
		expect(screen.container.querySelector(".waterfall-scroll")).not.toBeNull();
		expect(screen.container.querySelector("table")?.getAttribute("aria-rowcount")).toBe("41");
		const rowsRendered = [...screen.container.querySelectorAll("tbody tr[data-waterfall-index]")];
		expect(rowsRendered.map((r) => r.getAttribute("data-waterfall-id"))).toEqual(["s0", "s1", "s2", "s3", "s4", "s5"]);
		expect(rowsRendered.at(0)?.getAttribute("aria-rowindex")).toBe("2");
		const spacers = [...screen.container.querySelectorAll(".waterfall-spacer")];
		expect(spacers).toHaveLength(2);
		expect(spacers.at(1)?.querySelector("td")?.getAttribute("style")).toContain("680px");
	});

	test("a focus move that shifts the window writes scrollTop and focuses the row", () => {
		const screen = render(() => <Waterfall spans={many(40)} label="trace" virtual={{ height: 60, rowHeight: 20 }} />);
		const scroller = screen.container.querySelector(".waterfall-scroll") as HTMLElement;
		fireEvent.keyDown(row(screen, "s0"), { key: "PageDown" });
		// pageRows = 60/20 - 1 = 2 → lands on s2; inside the band, no scroll change.
		expect(active(screen).getAttribute("data-waterfall-id")).toBe("s2");
		expect(scroller.scrollTop).toBe(0);
		// ArrowDown twice more reaches s4 (still visible); End jumps to s39 and scrolls.
		fireEvent.keyDown(active(screen), { key: "ArrowDown" });
		fireEvent.keyDown(active(screen), { key: "ArrowDown" });
		expect(active(screen).getAttribute("data-waterfall-id")).toBe("s4");
		fireEvent.keyDown(active(screen), { key: "End" });
		expect(active(screen).getAttribute("data-waterfall-id")).toBe("s39");
		expect(scroller.scrollTop).toBe(740);
		const last = [...screen.container.querySelectorAll("tbody tr[data-waterfall-index]")].at(-1);
		expect(last?.getAttribute("data-waterfall-id")).toBe("s39");
	});
});
