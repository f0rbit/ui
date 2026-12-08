import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "@solidjs/testing-library";
import { Section } from "./section";

afterEach(cleanup);

describe("Section", () => {
	test.each([
		["null", null],
		["false", false],
		["an empty array", []],
	])("renders the empty slot when children are %s", (_label, empty_children) => {
		const screen = render(() => (
			<Section title="stage events" empty="No events yet">
				{empty_children}
			</Section>
		));
		expect(screen.getByText("No events yet")).toBeTruthy();
		expect(screen.getByRole("region", { name: "stage events" })).toBeTruthy();
	});

	test("renders children and not the empty slot when there is content", () => {
		const screen = render(() => (
			<Section title="stage events" empty="No events yet">
				<p>deploy completed</p>
			</Section>
		));
		expect(screen.getByText("deploy completed")).toBeTruthy();
		expect(screen.queryByText("No events yet")).toBeNull();
	});

	test("renders nothing when empty and hideWhenEmpty is set", () => {
		const screen = render(() => (
			<Section title="stage events" hideWhenEmpty>
				{[]}
			</Section>
		));
		expect(screen.queryByRole("region")).toBeNull();
		expect(screen.queryByText("stage events")).toBeNull();
	});
});
