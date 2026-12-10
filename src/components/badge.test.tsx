import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "@solidjs/testing-library";
import { Badge } from "./badge";

afterEach(cleanup);

describe("Badge", () => {
	test("renders its variant class", () => {
		const screen = render(() => <Badge variant="success">deployed</Badge>);
		const badge = screen.getByText("deployed");
		expect(badge.classList.contains("badge")).toBe(true);
		expect(badge.classList.contains("badge-success")).toBe(true);
	});

	test("shape=plain adds only the plain class", () => {
		const screen = render(() => <Badge shape="plain">251</Badge>);
		const badge = screen.getByText("251");
		expect(badge.className).toBe("badge badge-plain");
	});

	test("shape=plain keeps the tone class and combines with size", () => {
		const screen = render(() => (
			<Badge shape="plain" variant="error" size="sm">
				3
			</Badge>
		));
		const badge = screen.getByText("3");
		expect(badge.className).toBe("badge badge-error badge-sm badge-plain");
	});

	test("plain and square are mutually exclusive shapes", () => {
		const screen = render(() => <Badge shape="plain">n</Badge>);
		const badge = screen.getByText("n");
		expect(badge.classList.contains("badge-square")).toBe(false);
	});
});
