import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "@solidjs/testing-library";
import { ErrorState } from "./error-state";

afterEach(cleanup);

describe("ErrorState", () => {
	test("is a region named by its h1, with code, description and actions in order", () => {
		const screen = render(() => (
			<ErrorState
				code="404"
				title="page not found"
				description="It may have moved, or the link is wrong."
				actions={<a href="/">go home</a>}
			/>
		));
		const region = screen.getByRole("region", { name: "page not found" });
		expect(region.classList.contains("error-state")).toBe(true);
		expect(region.classList.contains("error-state-center")).toBe(false);
		const heading = screen.getByRole("heading", { level: 1, name: "page not found" });
		expect(heading.classList.contains("error-state-title")).toBe(true);
		const parts = [...region.children].map((el) => el.className);
		expect(parts).toEqual(["error-state-code", "error-state-title", "error-state-description", "error-state-actions"]);
		expect(screen.getByText("go home").closest(".error-state-actions")).not.toBeNull();
	});

	test("omits empty parts; level 2 and align center", () => {
		const screen = render(() => <ErrorState title="nothing here" level={2} align="center" data-testid="state" />);
		const region = screen.getByTestId("state");
		expect(region.classList.contains("error-state-center")).toBe(true);
		expect(screen.getByRole("heading", { level: 2, name: "nothing here" })).toBeDefined();
		expect(region.querySelector(".error-state-code, .error-state-description, .error-state-actions")).toBeNull();
	});
});
