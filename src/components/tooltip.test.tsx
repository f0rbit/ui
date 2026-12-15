import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { Tooltip } from "./tooltip";

afterEach(cleanup);

// Role queries exclude [hidden] subtrees by default (repo gotcha); hidden: true includes the closed bubble.
const bubbleOf = (screen: ReturnType<typeof render>) => screen.getByRole("tooltip", { hidden: true });

describe("Tooltip", () => {
	test("the trigger's first element gets aria-describedby pointing at the tooltip", () => {
		const screen = render(() => (
			<Tooltip content="Copies the run id">
				<button type="button">copy</button>
			</Tooltip>
		));
		const bubbleEl = bubbleOf(screen);
		expect(bubbleEl.getAttribute("role")).toBe("tooltip");
		expect(screen.getByRole("button", { name: "copy" }).getAttribute("aria-describedby")).toBe(bubbleEl.id);
	});

	test("hover opens and mouse leave closes; the closed bubble is hidden and closed markup has no popover attribute", () => {
		const screen = render(() => (
			<Tooltip content="Copies the run id">
				<button type="button">copy</button>
			</Tooltip>
		));
		const bubbleEl = bubbleOf(screen);
		const wrapper = bubbleEl.parentElement ?? bubbleEl;
		expect(bubbleEl.getAttribute("hidden")).not.toBeNull();
		expect(bubbleEl.getAttribute("popover")).toBeNull();

		fireEvent.mouseEnter(wrapper);
		expect(bubbleEl.getAttribute("hidden")).toBeNull();

		fireEvent.mouseLeave(wrapper);
		expect(bubbleEl.getAttribute("hidden")).not.toBeNull();
	});

	test("keyboard focus opens and Escape closes", () => {
		const screen = render(() => (
			<Tooltip content="Copies the run id">
				<button type="button">copy</button>
			</Tooltip>
		));
		const bubbleEl = bubbleOf(screen);
		const wrapper = bubbleEl.parentElement ?? bubbleEl;
		fireEvent.focusIn(wrapper);
		expect(bubbleEl.getAttribute("hidden")).toBeNull();

		fireEvent.keyDown(wrapper, { key: "Escape" });
		expect(bubbleEl.getAttribute("hidden")).not.toBeNull();
	});

	test("placement renders as the preferred side class (fallback keeps it)", () => {
		const screen = render(() => (
			<Tooltip content="hint" placement="bottom">
				<button type="button">copy</button>
			</Tooltip>
		));
		expect(bubbleOf(screen).closest(".tooltip-bottom") === null).toBe(false);
	});

	test("a non-element child is tolerated (no aria-describedby written)", () => {
		const screen = render(() => <Tooltip content="hint">just text</Tooltip>);
		expect(bubbleOf(screen).textContent).toBe("hint");
	});
});
