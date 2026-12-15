import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "bun:test";
import { createSignal } from "solid-js";
import type { SplitterOrientation } from "./splitter";
import { Splitter, clampSplit, splitFromPointer } from "./splitter";

afterEach(cleanup);

const noop = () => undefined;

const gutterOf = (container: HTMLElement) => {
	const el = container.querySelector<HTMLElement>(".splitter-gutter");
	expect(el).toBeInstanceOf(HTMLElement);
	return el as HTMLElement;
};

// A 1000px-wide container: the 6px gutter leaves 994px of split axis.
const wideRect = new DOMRect(0, 0, 1000, 400);
const tallRect = new DOMRect(0, 0, 400, 1000);
const measureOf = (the_rect: DOMRect) => () => the_rect;

// Controlled means the consumer applies the change: a signal parent that loops
// onChange back into value, recording everything it saw.
const renderControlled = (options: {
	initial: number;
	received: number[];
	min?: number;
	max?: number;
	orientation?: SplitterOrientation;
	measure?: (element: HTMLElement) => DOMRect;
}) => {
	const { initial, received, min, max, orientation, measure } = options;
	return render(() => {
		const [value, setValue] = createSignal(initial);
		return (
			<Splitter
				label="editor"
				start="a"
				end="b"
				value={value()}
				onChange={(next) => {
					received.push(next);
					setValue(next);
				}}
				min={min}
				max={max}
				orientation={orientation}
				measure={measure}
			/>
		);
	});
};

describe("clampSplit", () => {
	test("keeps an in-bounds value", () => {
		expect(clampSplit(40, 0, 100)).toBe(40);
	});

	test("clamps below min and above max", () => {
		expect(clampSplit(-5, 10, 90)).toBe(10);
		expect(clampSplit(150, 10, 90)).toBe(90);
	});
});

describe("splitFromPointer", () => {
	test("maps a pointer over the rect minus the 6px gutter", () => {
		const at = (x: number) => splitFromPointer(wideRect, { x, y: 0 }, "horizontal");
		expect(at(0)).toBe(0);
		// 994px usable: halfway is 497px, not 500px.
		expect(at(497)).toBeCloseTo(50);
		expect(at(994)).toBe(100);
	});

	test("works on the vertical axis", () => {
		const at = (y: number) => splitFromPointer(tallRect, { x: 0, y }, "vertical");
		expect(at(497)).toBeCloseTo(50);
		expect(at(994)).toBe(100);
	});

	test("a zero-width usable axis yields 0", () => {
		expect(splitFromPointer(new DOMRect(0, 0, 6, 400), { x: 6, y: 0 }, "horizontal")).toBe(0);
	});
});

describe("Splitter (horizontal)", () => {
	test("renders a grid with panes, a focusable separator and aria values", () => {
		const screen = render(() => (
			<Splitter label="editor" start={<div>left</div>} end={<div>right</div>} value={40} onChange={noop} />
		));
		const gutter = gutterOf(screen.container);
		expect(gutter.getAttribute("role")).toBe("separator");
		expect(gutter.getAttribute("aria-orientation")).toBe("vertical");
		expect(gutter.getAttribute("aria-label")).toBe("editor");
		expect(gutter.getAttribute("aria-valuenow")).toBe("40");
		expect(gutter.getAttribute("aria-valuemin")).toBe("0");
		expect(gutter.getAttribute("aria-valuemax")).toBe("100");
		expect(gutter.tabIndex).toBe(0);
		const start = screen.container.querySelector(".splitter-pane");
		expect(start?.id === gutter.getAttribute("aria-controls")).toBe(true);
		expect(start?.textContent).toBe("left");
	});

	test("ArrowRight steps 2%, Shift+ArrowRight 10%", () => {
		const received: number[] = [];
		const screen = renderControlled({ initial: 40, received });
		const gutter = gutterOf(screen.container);
		fireEvent.keyDown(gutter, { key: "ArrowRight" });
		fireEvent.keyDown(gutter, { key: "ArrowRight", shiftKey: true });
		expect(received).toEqual([42, 52]);
	});

	test("ArrowLeft steps back", () => {
		const received: number[] = [];
		const screen = renderControlled({ initial: 40, received });
		fireEvent.keyDown(gutterOf(screen.container), { key: "ArrowLeft" });
		expect(received).toEqual([38]);
	});

	test("Home and End go to min and max", () => {
		const received: number[] = [];
		const screen = renderControlled({ initial: 40, min: 10, max: 90, received });
		const gutter = gutterOf(screen.container);
		fireEvent.keyDown(gutter, { key: "Home" });
		fireEvent.keyDown(gutter, { key: "End" });
		expect(received).toEqual([10, 90]);
	});

	test("an out-of-range controlled value renders clamped", () => {
		const screen = render(() => <Splitter label="editor" start="a" end="b" value={150} onChange={noop} />);
		expect(gutterOf(screen.container).getAttribute("aria-valuenow")).toBe("100");
	});

	test("keyboard steps clamp into min and max", () => {
		const received: number[] = [];
		const screen = renderControlled({ initial: 48, min: 10, max: 50, received });
		const gutter = gutterOf(screen.container);
		fireEvent.keyDown(gutter, { key: "ArrowRight" });
		fireEvent.keyDown(gutter, { key: "ArrowRight", shiftKey: true });
		expect(received).toEqual([50, 50]);
	});

	test("Enter collapses to min and again restores", () => {
		const received: number[] = [];
		const screen = renderControlled({ initial: 40, received });
		const gutter = gutterOf(screen.container);
		fireEvent.keyDown(gutter, { key: "Enter" });
		fireEvent.keyDown(gutter, { key: "Enter" });
		expect(received).toEqual([0, 40]);
	});

	test("a pointer drag computes % through splitFromPointer and sets data-dragging", () => {
		const received: number[] = [];
		const screen = renderControlled({ initial: 40, received, measure: measureOf(wideRect) });
		const gutter = gutterOf(screen.container);
		fireEvent.pointerDown(gutter, { pointerId: 1, clientX: 248.5, clientY: 0 });
		expect(gutter.getAttribute("data-dragging")).toBe("true");
		// 248.5px of a 994px axis is exactly 25%.
		fireEvent.pointerMove(gutter, { pointerId: 1, clientX: 497, clientY: 0 });
		fireEvent.pointerUp(gutter, { pointerId: 1 });
		expect(gutter.getAttribute("data-dragging")).toBeNull();
		expect(received).toEqual([25, 50]);
	});

	test("pointercancel clears data-dragging", () => {
		const received: number[] = [];
		const screen = renderControlled({ initial: 40, received, measure: measureOf(wideRect) });
		const gutter = gutterOf(screen.container);
		fireEvent.pointerDown(gutter, { pointerId: 1, clientX: 0, clientY: 0 });
		fireEvent.pointerCancel(gutter, { pointerId: 1 });
		expect(gutter.getAttribute("data-dragging")).toBeNull();
	});

	test("uncontrolled mode tracks defaultValue internally", () => {
		const received: number[] = [];
		const screen = render(() => (
			<Splitter label="editor" start="a" end="b" defaultValue={30} onChange={(value) => received.push(value)} />
		));
		const gutter = gutterOf(screen.container);
		expect(gutter.getAttribute("aria-valuenow")).toBe("30");
		fireEvent.keyDown(gutter, { key: "ArrowRight" });
		expect(received).toEqual([32]);
		expect(gutter.getAttribute("aria-valuenow")).toBe("32");
	});

	test("uncontrolled without defaultValue starts at 50", () => {
		const screen = render(() => <Splitter label="editor" start="a" end="b" onChange={noop} />);
		expect(gutterOf(screen.container).getAttribute("aria-valuenow")).toBe("50");
	});
});

describe("Splitter (vertical)", () => {
	test("swaps aria-orientation and the arrow keys", () => {
		const received: number[] = [];
		const screen = renderControlled({ initial: 40, orientation: "vertical", received });
		const gutter = gutterOf(screen.container);
		expect(gutter.getAttribute("aria-orientation")).toBe("horizontal");
		fireEvent.keyDown(gutter, { key: "ArrowDown" });
		fireEvent.keyDown(gutter, { key: "ArrowUp" });
		// Left/Right do nothing in vertical orientation.
		fireEvent.keyDown(gutter, { key: "ArrowLeft" });
		expect(received).toEqual([42, 40]);
	});

	test("a pointer drag maps the y axis", () => {
		const received: number[] = [];
		const screen = renderControlled({
			initial: 40,
			orientation: "vertical",
			received,
			measure: measureOf(tallRect),
		});
		fireEvent.pointerDown(gutterOf(screen.container), { pointerId: 1, clientX: 0, clientY: 248.5 });
		expect(received).toEqual([25]);
	});
});

describe("Splitter orientations type", () => {
	test("rejects an unknown orientation", () => {
		render(() => (
			// @ts-expect-error: orientation is "horizontal" | "vertical"
			<Splitter label="editor" start="a" end="b" orientation="diagonal" value={40} onChange={noop} />
		));
	});
});
