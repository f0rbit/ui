import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "@solidjs/testing-library";
import { Separator } from "./separator";
import type { SeparatorVerticalProps } from "./separator";

afterEach(cleanup);

describe("Separator", () => {
	test("horizontal is the default and decorative by default", () => {
		const screen = render(() => <Separator />);
		const sep = screen.container.querySelector("div.separator");
		expect(sep?.className).toBe("separator separator-horizontal");
		expect(sep?.getAttribute("role")).toBe("none");
		expect(sep?.getAttribute("aria-hidden")).toBe("true");
		expect(sep?.getAttribute("aria-orientation")).toBeNull();
		expect(sep?.querySelector(".separator-label")).toBeNull();
	});

	test("decorative vertical separator stretches, no orientation attribute", () => {
		const screen = render(() => <Separator orientation="vertical" />);
		const sep = screen.container.querySelector("div.separator");
		expect(sep?.className).toBe("separator separator-vertical");
		expect(sep?.getAttribute("role")).toBe("none");
		expect(sep?.getAttribute("aria-hidden")).toBe("true");
		expect(sep?.getAttribute("aria-orientation")).toBeNull();
	});

	test("non-decorative renders role=separator with aria-orientation", () => {
		const screen = render(() => <Separator decorative={false} />);
		const sep = screen.container.querySelector("div.separator");
		expect(sep?.getAttribute("role")).toBe("separator");
		expect(sep?.getAttribute("aria-orientation")).toBe("horizontal");
		expect(sep?.getAttribute("aria-hidden")).toBeNull();
	});

	test("non-decorative vertical reports vertical orientation", () => {
		const screen = render(() => <Separator orientation="vertical" decorative={false} />);
		const sep = screen.container.querySelector("div.separator");
		expect(sep?.getAttribute("role")).toBe("separator");
		expect(sep?.getAttribute("aria-orientation")).toBe("vertical");
	});

	test("a horizontal separator may carry a centred label", () => {
		const screen = render(() => <Separator>or</Separator>);
		const sep = screen.container.querySelector("div.separator");
		expect(sep?.className).toBe("separator separator-horizontal separator-has-label");
		expect(screen.container.querySelector(".separator-label")?.textContent).toBe("or");
	});

	test("attributes spread through", () => {
		const screen = render(() => <Separator id="sep-1" data-testid="under-line" />);
		const sep = screen.container.querySelector("#sep-1");
		expect(sep?.getAttribute("data-testid")).toBe("under-line");
	});

	test("children on a vertical separator don't compile", () => {
		const vertical: SeparatorVerticalProps = { orientation: "vertical" };
		expect(vertical.orientation).toBe("vertical");
		// @ts-expect-error children on a vertical separator don't compile
		vertical.children = "or";
	});
});
