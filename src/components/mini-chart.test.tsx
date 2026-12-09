import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { MiniChart, type MiniChartSeries } from "./mini-chart";

afterEach(cleanup);

const DAY = 86_400_000;
const START = Date.UTC(2026, 10, 24);

const requests: MiniChartSeries = {
	id: "requests",
	label: "requests",
	points: [820, 910, 870, 1040, 1450].map((y, i) => ({ x: START + i * DAY, y })),
};
const errors: MiniChartSeries = {
	id: "errors",
	label: "errors",
	band: "sub",
	tone: "error",
	points: [2, 1, 3, 0, 4].map((y, i) => ({ x: new Date(START + i * DAY), y })),
};

const readout = (container: HTMLElement) => container.querySelector(".mini-chart-readout");
/** Whether each series' `<g>` has an area fill, in series order. */
const fills = (container: HTMLElement) =>
	[...container.querySelectorAll(".mini-chart-lines g")].map((g) => g.querySelector(".mini-chart-area") !== null);

describe("MiniChart", () => {
	test("full size renders nice y ticks, x labels, end labels and a legend for two series", () => {
		const screen = render(() => <MiniChart ariaLabel="requests and errors" series={[requests, errors]} />);
		const plot = screen.getByRole("group", { name: "requests and errors" });
		expect(plot.getAttribute("tabindex")).toBe("0");
		const ticks = [...plot.querySelectorAll(".mini-chart-y:not(.mini-chart-y-sub)")].map((el) => el.textContent);
		expect(ticks).toEqual(["0", "750", "1.5k"]);
		const xLabels = [...plot.querySelectorAll(".mini-chart-x")].map((el) => el.textContent);
		expect(xLabels).toEqual(["24 nov", "26 nov", "28 nov"]);
		expect(plot.querySelector(".mini-chart-end")?.textContent).toBe("1,450");
		expect(screen.container.querySelector(".mini-chart-legend")?.textContent).toContain("errors");
		expect(screen.container.querySelector(".mini-chart-stacked")).not.toBeNull();
		const errorLine = [...plot.querySelectorAll("g")].at(1);
		expect(errorLine?.getAttribute("style")).toContain("var(--error-fg)");
	});

	test("inline size drops axes and legend for a single series", () => {
		const screen = render(() => <MiniChart size="inline" ariaLabel="requests" series={[requests]} />);
		expect(screen.container.querySelector(".mini-chart-y")).toBeNull();
		expect(screen.container.querySelector(".mini-chart-x")).toBeNull();
		expect(screen.container.querySelector(".mini-chart-legend")).toBeNull();
	});

	test("inline size never renders a legend, even for two series", () => {
		const screen = render(() => (
			<MiniChart size="inline" ariaLabel="requests and errors" series={[requests, errors]} />
		));
		expect(screen.container.querySelector(".mini-chart-legend")).toBeNull();
		expect(screen.container.querySelector(".mini-chart-swatch")).toBeNull();
	});

	test("a visually-hidden table carries every value", () => {
		const screen = render(() => <MiniChart ariaLabel="traffic" series={[requests, errors]} />);
		const table = screen.getByRole("table", { name: "traffic" });
		expect(table.querySelectorAll("tbody tr").length).toBe(5);
		expect(table.textContent).toContain("1,450");
	});

	test("arrow keys step the crosshair and escape clears it", () => {
		const screen = render(() => <MiniChart ariaLabel="traffic" series={[requests, errors]} />);
		const plot = screen.getByRole("group", { name: "traffic" });
		fireEvent.keyDown(plot, { key: "ArrowRight" });
		expect(readout(screen.container)?.textContent).toContain("24 nov");
		expect(readout(screen.container)?.textContent).toContain("820 requests");
		expect(readout(screen.container)?.textContent).toContain("2 errors");
		fireEvent.keyDown(plot, { key: "ArrowRight" });
		expect(readout(screen.container)?.textContent).toContain("910 requests");
		fireEvent.keyDown(plot, { key: "ArrowLeft" });
		expect(readout(screen.container)?.textContent).toContain("820 requests");
		expect(screen.container.querySelectorAll(".mini-chart-marker").length).toBe(2);
		expect(screen.container.querySelector(".mini-chart-crosshair")).not.toBeNull();
		fireEvent.keyDown(plot, { key: "Escape" });
		expect(readout(screen.container)).toBeNull();
	});

	test("the plot is marked active while the readout shows, so end labels hide", () => {
		const screen = render(() => <MiniChart ariaLabel="traffic" series={[requests]} />);
		const plot = screen.getByRole("group", { name: "traffic" });
		expect(plot.hasAttribute("data-active")).toBe(false);
		fireEvent.keyDown(plot, { key: "ArrowRight" });
		expect(plot.hasAttribute("data-active")).toBe(true);
		fireEvent.keyDown(plot, { key: "Escape" });
		expect(plot.hasAttribute("data-active")).toBe(false);
	});

	test("compact fits two ticks to the data; the sub band and full size keep 0", () => {
		const compact = render(() => <MiniChart size="compact" ariaLabel="compact" series={[requests]} />);
		const compactPlot = compact.getByRole("group", { name: "compact" });
		const compactTicks = [...compactPlot.querySelectorAll(".mini-chart-y")].map((el) => el.textContent);
		expect(compactTicks).toEqual(["800", "1.5k"]);
		cleanup();
		const full = render(() => <MiniChart ariaLabel="full" series={[requests, errors]} />);
		const subTicks = [...full.container.querySelectorAll(".mini-chart-y-sub")].map((el) => el.textContent);
		expect(subTicks.at(0)).toBe("0");
	});

	test("pointerleave clears a hover readout", () => {
		const screen = render(() => <MiniChart ariaLabel="traffic" series={[requests]} />);
		const plot = screen.getByRole("group", { name: "traffic" });
		fireEvent.pointerMove(plot, { pointerType: "mouse", clientX: 0 });
		expect(readout(screen.container)?.classList.contains("tooltip-surface")).toBe(true);
		fireEvent.pointerLeave(plot, { pointerType: "mouse" });
		expect(readout(screen.container)).toBeNull();
	});

	test("a tap pins the readout and a tap outside clears it", () => {
		const screen = render(() => (
			<div>
				<MiniChart ariaLabel="traffic" series={[requests]} />
				<button type="button">elsewhere</button>
			</div>
		));
		const plot = screen.getByRole("group", { name: "traffic" });
		fireEvent.pointerDown(plot, { pointerType: "touch", clientX: 0 });
		fireEvent.pointerLeave(plot, { pointerType: "touch" });
		expect(readout(screen.container)?.hasAttribute("data-pinned")).toBe(true);
		expect(readout(screen.container)?.textContent).toContain("820 requests");
		fireEvent.pointerDown(plot, { pointerType: "touch", clientX: 0 });
		expect(readout(screen.container)).not.toBeNull();
		fireEvent.pointerDown(screen.getByRole("button", { name: "elsewhere" }), { pointerType: "touch" });
		expect(readout(screen.container)).toBeNull();
	});

	test("fewer than minPoints renders the single-point state", () => {
		const one: MiniChartSeries = { id: "events", label: "events", points: [{ x: START + 10 * DAY, y: 1 }] };
		const screen = render(() => <MiniChart size="compact" ariaLabel="events" series={[one]} />);
		expect(screen.getByText("not enough data for a trend")).toBeDefined();
		expect(screen.getByText("1 events · 4 dec")).toBeDefined();
		expect(screen.queryByRole("group")).toBeNull();
		expect(screen.getByRole("img", { name: "events" })).toBeDefined();
	});

	test("minPoints is configurable", () => {
		const screen = render(() => <MiniChart minPoints={10} ariaLabel="requests" series={[requests]} />);
		expect(screen.getByText("not enough data for a trend")).toBeDefined();
	});

	describe("area fill", () => {
		const latency: MiniChartSeries = {
			id: "latency",
			label: "latency",
			points: [120, 140, 130, 160, 150].map((y, i) => ({ x: START + i * DAY, y })),
		};
		const warnings: MiniChartSeries = { ...errors, id: "warnings", label: "warnings", tone: "warning" };

		test("a single series keeps its fill", () => {
			const screen = render(() => <MiniChart ariaLabel="requests" series={[requests]} />);
			expect(fills(screen.container)).toEqual([true]);
		});

		test("two series sharing the main band draw lines only", () => {
			const screen = render(() => <MiniChart ariaLabel="requests and latency" series={[requests, latency]} />);
			expect(fills(screen.container)).toEqual([false, false]);
			expect(screen.container.querySelectorAll(".mini-chart-line").length).toBe(2);
		});

		test("one main series plus a sub band keeps both fills (bands count separately)", () => {
			const screen = render(() => <MiniChart ariaLabel="requests and errors" series={[requests, errors]} />);
			expect(fills(screen.container)).toEqual([true, true]);
		});

		test("two main series plus one sub series: main lines only, sub filled", () => {
			const screen = render(() => <MiniChart ariaLabel="mixed" series={[requests, latency, errors]} />);
			expect(fills(screen.container)).toEqual([false, false, true]);
		});

		test("two sub series draw lines only while a lone main series keeps its fill", () => {
			const screen = render(() => <MiniChart ariaLabel="mixed" series={[requests, errors, warnings]} />);
			expect(fills(screen.container)).toEqual([true, false, false]);
		});

		test("a series with no points doesn't count towards its band", () => {
			const none: MiniChartSeries = { id: "none", label: "none", points: [] };
			const screen = render(() => <MiniChart ariaLabel="requests" series={[requests, none]} />);
			expect(fills(screen.container).at(0)).toBe(true);
		});

		test("inline never fills", () => {
			const screen = render(() => <MiniChart size="inline" ariaLabel="requests" series={[requests]} />);
			expect(fills(screen.container)).toEqual([false]);
		});
	});

	test("the visually-hidden data table sits in a clipped wrapper, not styled itself", () => {
		const screen = render(() => <MiniChart ariaLabel="requests" series={[requests]} />);
		const table = screen.container.querySelector("table.mini-chart-table");
		expect(table?.parentElement?.classList.contains("mini-chart-table-wrap")).toBe(true);
		expect(table?.querySelectorAll("tbody tr").length).toBe(5);
	});

	test("no points renders the empty state", () => {
		const screen = render(() => (
			<MiniChart
				ariaLabel="requests"
				series={[{ id: "requests", label: "requests", points: [] }]}
				empty={<b>no requests in this window</b>}
			/>
		));
		expect(screen.getByText("no requests in this window")).toBeDefined();
		expect(screen.queryByRole("table")).toBeNull();
	});
});
