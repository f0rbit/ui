import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { SegmentedControl } from "./segmented-control";

afterEach(cleanup);

describe("SegmentedControl", () => {
	test("renders a nav of links with aria-current=page when every item has an href", () => {
		const screen = render(() => (
			<SegmentedControl
				label="pipeline sections"
				value="runs"
				items={[
					{ value: "runs", href: "?tab=runs", count: 2 },
					{ value: "dashboard", href: "?tab=dashboard" },
				]}
			/>
		));
		expect(screen.getByRole("navigation", { name: "pipeline sections" })).toBeTruthy();
		const runs = screen.getByRole("link", { name: /runs/ });
		const dashboard = screen.getByRole("link", { name: "dashboard" });
		expect(runs.getAttribute("aria-current")).toBe("page");
		expect(runs.getAttribute("href")).toBe("?tab=runs");
		expect(runs.querySelector(".badge.badge-sm")?.textContent).toBe("2");
		expect(dashboard.hasAttribute("aria-current")).toBe(false);
		expect(screen.queryByRole("radiogroup")).toBeNull();
	});

	test("passes per-item attrs to links and buttons, appending class and keeping its own aria", () => {
		const links = render(() => (
			<SegmentedControl
				label="view"
				value="list"
				items={[
					{ value: "canvas", href: "?view=canvas", attrs: { "data-testid": "view-canvas" } },
					{
						value: "list",
						href: "?view=list",
						attrs: { "data-testid": "view-list", class: "view-toggle", "aria-current": "false", href: "/nope" },
					},
				]}
			/>
		));
		const list = links.getByTestId("view-list");
		expect(list.tagName).toBe("A");
		expect(list.getAttribute("class")).toBe("segmented-item segmented-active view-toggle");
		expect(list.getAttribute("aria-current")).toBe("page");
		expect(list.getAttribute("href")).toBe("?view=list");
		expect(links.getByTestId("view-canvas").hasAttribute("aria-current")).toBe(false);
		cleanup();

		const radios = render(() => (
			<SegmentedControl
				label="range"
				value="day"
				items={[{ value: "day", attrs: { "data-testid": "range-day", role: "tab" } }, { value: "week" }]}
			/>
		));
		const day = radios.getByTestId("range-day");
		expect(day.tagName).toBe("BUTTON");
		expect(day.getAttribute("role")).toBe("radio");
		expect(day.getAttribute("aria-checked")).toBe("true");
	});

	test("renders a radiogroup that moves selection with the arrow keys", () => {
		const [value, setValue] = createSignal("24h");
		const screen = render(() => (
			<SegmentedControl
				label="window"
				value={value()}
				onChange={setValue}
				items={[{ value: "1h" }, { value: "24h" }, { value: "7d" }]}
			/>
		));
		const group = screen.getByRole("radiogroup", { name: "window" });
		const selected = screen.getByRole("radio", { name: "24h" });
		expect(selected.getAttribute("aria-checked")).toBe("true");
		expect(selected.tabIndex).toBe(0);
		expect(screen.getByRole("radio", { name: "1h" }).tabIndex).toBe(-1);

		fireEvent.keyDown(group, { key: "ArrowRight" });
		expect(value()).toBe("7d");
		expect(screen.getByRole("radio", { name: "7d" }).getAttribute("aria-checked")).toBe("true");

		fireEvent.keyDown(group, { key: "ArrowRight" });
		expect(value()).toBe("1h");

		fireEvent.click(screen.getByRole("radio", { name: "24h" }));
		expect(value()).toBe("24h");
	});
});
