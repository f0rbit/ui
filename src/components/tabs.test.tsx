import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { Tab, TabList, TabPanel, Tabs } from "./tabs";

afterEach(cleanup);

const renderTabs = () =>
	render(() => (
		<Tabs defaultValue="one">
			<TabList>
				<Tab value="one">One</Tab>
				<Tab value="two">Two</Tab>
				<Tab value="three">Three</Tab>
			</TabList>
			<TabPanel value="one">first panel</TabPanel>
			<TabPanel value="two">second panel</TabPanel>
			<TabPanel value="three">third panel</TabPanel>
		</Tabs>
	));

describe("Tabs", () => {
	test("marks the default tab selected with the only tab stop", () => {
		const screen = renderTabs();
		const one = screen.getByRole("tab", { name: "One" });
		const two = screen.getByRole("tab", { name: "Two" });
		expect(one.getAttribute("aria-selected")).toBe("true");
		expect(one.getAttribute("tabindex")).toBe("0");
		expect(two.getAttribute("tabindex")).toBe("-1");
		expect(screen.getByText("second panel").hidden).toBe(true);
	});

	test("ArrowRight moves the selection and focus to the next tab", () => {
		const screen = renderTabs();
		const one = screen.getByRole("tab", { name: "One" });
		const two = screen.getByRole("tab", { name: "Two" });
		one.focus();
		fireEvent.keyDown(one, { key: "ArrowRight" });
		expect(two.getAttribute("aria-selected")).toBe("true");
		expect(two.getAttribute("tabindex")).toBe("0");
		expect(one.getAttribute("aria-selected")).toBe("false");
		expect(one.getAttribute("tabindex")).toBe("-1");
		expect(document.activeElement).toBe(two);
		expect(screen.getByText("second panel").hidden).toBe(false);
		expect(screen.getByText("first panel").hidden).toBe(true);
	});

	test("ArrowLeft wraps, Home and End jump to the ends", () => {
		const screen = renderTabs();
		const one = screen.getByRole("tab", { name: "One" });
		const three = screen.getByRole("tab", { name: "Three" });
		fireEvent.keyDown(one, { key: "ArrowLeft" });
		expect(three.getAttribute("aria-selected")).toBe("true");
		fireEvent.keyDown(three, { key: "Home" });
		expect(one.getAttribute("aria-selected")).toBe("true");
		fireEvent.keyDown(one, { key: "End" });
		expect(three.getAttribute("aria-selected")).toBe("true");
	});

	test("a Tab with href renders a link tab", () => {
		const screen = render(() => (
			<Tabs defaultValue="runs">
				<TabList>
					<Tab value="runs" href="/runs">
						Runs
					</Tab>
					<Tab value="grants" href="/grants">
						Grants
					</Tab>
				</TabList>
			</Tabs>
		));
		const runs = screen.getByRole("tab", { name: "Runs" });
		const grants = screen.getByRole("tab", { name: "Grants" });
		expect(runs.tagName).toBe("A");
		expect(runs.getAttribute("href")).toBe("/runs");
		expect(runs.getAttribute("aria-selected")).toBe("true");
		expect(runs.hasAttribute("type")).toBe(false);

		// Arrows move focus between link tabs; selection follows navigation instead.
		fireEvent.keyDown(runs, { key: "ArrowRight" });
		expect(document.activeElement).toBe(grants);
		expect(grants.getAttribute("tabindex")).toBe("0");
		expect(runs.getAttribute("aria-selected")).toBe("true");
	});
});
