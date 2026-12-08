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
});
