import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "@solidjs/testing-library";
import { Status } from "./status";

afterEach(cleanup);

describe("Status", () => {
	test("pill renders the dot and label span, no role", () => {
		const screen = render(() => <Status state="error" label="Down" />);
		const status = screen.container.querySelector("span.status");
		expect(status).toBeTruthy();
		expect(status?.className).toBe("status status-error");
		expect(status?.getAttribute("role")).toBeNull();
		expect(status?.getAttribute("aria-label")).toBeNull();
		expect(status?.querySelector(".status-dot")).toBeTruthy();
		expect(status?.querySelector("span:not(.status-dot)")?.textContent).toBe("Down");
	});

	test("pill falls back to the default label", () => {
		const screen = render(() => <Status state="pending" />);
		expect(screen.container.querySelector("span.status")?.textContent).toBe("Pending");
	});

	test("dot variant is a bare dot with role=img and the default label", () => {
		const screen = render(() => <Status state="active" variant="dot" />);
		const status = screen.container.querySelector("span.status");
		expect(status).toBeTruthy();
		expect(status?.className).toBe("status status-active status-variant-dot");
		expect(status?.getAttribute("role")).toBe("img");
		expect(status?.getAttribute("aria-label")).toBe("Active");
		expect(status?.querySelector(".status-dot")).toBeTruthy();
		expect(status?.querySelector("span:not(.status-dot)")).toBeNull();
		expect(status?.textContent).toBe("");
	});

	test("dot variant uses a custom label", () => {
		const screen = render(() => <Status state="error" variant="dot" label="Feed failing" />);
		expect(screen.container.querySelector("span.status")?.getAttribute("aria-label")).toBe("Feed failing");
	});

	test("dot variant with an empty label falls back to the state name", () => {
		const screen = render(() => <Status state="inactive" variant="dot" label="" />);
		expect(screen.container.querySelector("span.status")?.getAttribute("aria-label")).toBe("Inactive");
	});
});
