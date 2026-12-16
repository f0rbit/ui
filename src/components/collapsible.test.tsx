import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { Collapsible } from "./collapsible";

afterEach(cleanup);

describe("Collapsible", () => {
	test("aria-expanded toggles with the content", () => {
		const screen = render(() => <Collapsible trigger="details">hidden body</Collapsible>);
		const trigger = screen.getByRole("button", { name: "details" });
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		expect(screen.queryByText("hidden body")).toBeNull();

		fireEvent.click(trigger);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		expect(screen.getByText("hidden body")).toBeTruthy();

		fireEvent.click(trigger);
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
	});

	test("the trigger controls a region labelled by it", () => {
		const screen = render(() => (
			<Collapsible trigger="details" defaultOpen>
				body
			</Collapsible>
		));
		const trigger = screen.getByRole("button", { name: "details" });
		const region = screen.getByRole("region", { name: "details" });
		expect(trigger.getAttribute("aria-controls")).toBe(region.id);
		expect(region.getAttribute("aria-labelledby")).toBe(trigger.id);
	});

	test("controlled: reports the next state and follows the open prop", () => {
		const changes: boolean[] = [];
		const screen = render(() => (
			<Collapsible trigger="details" open={false} onOpenChange={(open) => changes.push(open)}>
				body
			</Collapsible>
		));
		const trigger = screen.getByRole("button", { name: "details" });
		fireEvent.click(trigger);
		expect(changes).toEqual([true]);
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
	});

	test("headingLevel wraps the trigger in the requested heading", () => {
		const screen = render(() => (
			<Collapsible trigger="details" headingLevel={4}>
				body
			</Collapsible>
		));
		const heading = screen.getByRole("heading");
		expect(heading.tagName).toBe("H4");
		expect(heading.querySelector("button")?.textContent).toContain("details");
	});

	test("without headingLevel no heading is rendered", () => {
		const screen = render(() => <Collapsible trigger="details">body</Collapsible>);
		expect(screen.queryByRole("heading")).toBeNull();
	});

	test("disabled: the trigger cannot be toggled", () => {
		const screen = render(() => (
			<Collapsible trigger="details" disabled>
				body
			</Collapsible>
		));
		const trigger = screen.getByRole("button", { name: "details" });
		expect(trigger.hasAttribute("disabled")).toBe(true);
		fireEvent.click(trigger);
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		expect(screen.queryByText("body")).toBeNull();
	});
});
