import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "../../test/solid";
import { clockTicks, durationTicks, type TimeRange } from "./time-axis";
import { TimeAxis } from "./time-axis-view";

const HALDEN_RANGE: TimeRange = [Date.UTC(2027, 0, 12, 6), Date.UTC(2027, 0, 13, 0)];

const styleOf = (element: Element | null): string => (element?.getAttribute("style") ?? "").replace(/\s+/g, "");

afterEach(cleanup);

describe("TimeAxis", () => {
	test("renders an aria-hidden strip with one tick per input", () => {
		const screen = render(() => <TimeAxis ticks={clockTicks(HALDEN_RANGE, 180)} />);
		const axis = screen.container.querySelector("div.time-axis");
		expect(axis?.getAttribute("aria-hidden")).toBe("true");
		expect(screen.container.querySelectorAll(".time-axis-tick")).toHaveLength(7);
		expect(screen.container.querySelectorAll(".time-axis-mark")).toHaveLength(7);
	});

	test("positions ticks through the inline --time-axis-at custom property", () => {
		const screen = render(() => <TimeAxis ticks={clockTicks(HALDEN_RANGE, 180)} />);
		const styles = [...screen.container.querySelectorAll(".time-axis-tick")].map((element) => styleOf(element));
		expect(styles.at(0)).toContain("--time-axis-at:0%");
		expect(styles.at(1)).toContain("--time-axis-at:16.667%");
		expect(styles.at(3)).toContain("--time-axis-at:50%");
		expect(styles.at(-1)).toContain("--time-axis-at:100%");
	});

	test("duration ticks clamp outside the range and format through the label", () => {
		const screen = render(() => <TimeAxis ticks={durationTicks([0, 1450], 3)} />);
		const tickElements = [...screen.container.querySelectorAll(".time-axis-tick")];
		expect(tickElements.map((element) => element.textContent)).toEqual(["0 ms", "750 ms", "1.5 s"]);
		expect(styleOf(tickElements.at(-2) ?? null)).toContain("--time-axis-at:51.724%");
	});

	test("the first and last ticks carry edge alignment, the middle ticks none", () => {
		const screen = render(() => <TimeAxis ticks={clockTicks(HALDEN_RANGE, 180)} />);
		const tickElements = [...screen.container.querySelectorAll(".time-axis-tick")];
		expect(tickElements.at(0)?.getAttribute("data-edge")).toBe("start");
		expect(tickElements.at(3)?.getAttribute("data-edge")).toBeNull();
		expect(tickElements.at(-1)?.getAttribute("data-edge")).toBe("end");
	});

	test("a hidden tick keeps its mark and its label node, flagged data-hidden", () => {
		const screen = render(() => (
			<TimeAxis ticks={clockTicks(HALDEN_RANGE, 180)} hide={(tick) => tick.label === "12"} />
		));
		const hidden = [...screen.container.querySelectorAll(".time-axis-tick[data-hidden]")];
		expect(hidden).toHaveLength(1);
		const tick = hidden.at(0) ?? null;
		expect(tick?.querySelector(".time-axis-mark")).not.toBeNull();
		expect(tick?.querySelector(".time-axis-label")?.textContent).toBe("12");
	});

	test("no hide predicate leaves every tick visible", () => {
		const screen = render(() => <TimeAxis ticks={clockTicks(HALDEN_RANGE, 180)} />);
		expect(screen.container.querySelectorAll(".time-axis-tick[data-hidden]")).toHaveLength(0);
	});

	test("empty ticks render an empty strip deterministically", () => {
		const first = render(() => <TimeAxis ticks={[]} />);
		expect(first.container.querySelectorAll(".time-axis-tick")).toHaveLength(0);
		const second = render(() => <TimeAxis ticks={[]} />);
		expect(second.container.querySelector("div.time-axis")).not.toBeNull();
	});
});
