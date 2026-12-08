import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { Timeline } from "./timeline";

afterEach(cleanup);

describe("Timeline", () => {
	test("applies the tone class and renders meta", () => {
		const screen = render(() => <Timeline items={[{ id: 1, title: "deployed", tone: "success", meta: "2m ago" }]} />);
		expect(screen.getByText("2m ago").classList.contains("timeline-meta")).toBe(true);
		expect(screen.getByRole("listitem").classList.contains("timeline-item-success")).toBe(true);
	});

	test("an item with children is an expandable disclosure", () => {
		const screen = render(() => (
			<Timeline items={[{ id: 1, title: "gate verdict", children: <span>approved by you</span> }]} />
		));
		const toggle = screen.getByRole("button", { name: "gate verdict" });
		const body = screen.getByText("approved by you").parentElement;
		expect(toggle.getAttribute("aria-expanded")).toBe("false");
		expect(body?.hidden).toBe(true);
		expect(toggle.getAttribute("aria-controls")).toBe(body?.id ?? "");

		fireEvent.click(toggle);
		expect(toggle.getAttribute("aria-expanded")).toBe("true");
		expect(body?.hidden).toBe(false);
	});
});
