import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "@solidjs/testing-library";
import { Button, type ButtonTone, type ButtonVariant } from "./button";

afterEach(cleanup);

const variants: ButtonVariant[] = ["primary", "secondary", "ghost"];
const tones: ButtonTone[] = ["accent", "info", "success", "warning", "error"];
const toneColors: Record<ButtonTone, string> = {
	accent: "var(--accent)",
	info: "var(--info-fg)",
	success: "var(--success-fg)",
	warning: "var(--warning-fg)",
	error: "var(--error-fg)",
};

describe("Button", () => {
	test("variant is required", () => {
		// @ts-expect-error variant has no default in 0.2.0
		const screen = render(() => <Button>save</Button>);
		expect(screen.getByRole("button", { name: "save" })).toBeDefined();
	});

	for (const variant of variants) {
		test(`${variant} renders its class and no tone without a tone prop`, () => {
			const screen = render(() => <Button variant={variant}>go</Button>);
			const button = screen.getByRole("button", { name: "go" });
			expect(button.classList.contains("btn")).toBe(true);
			expect(button.classList.contains(`btn-${variant}`)).toBe(true);
			expect([...button.classList].some((c) => c.startsWith("btn-tone-"))).toBe(false);
			expect(button.style.getPropertyValue("--btn-tone")).toBe("");
		});

		for (const tone of tones) {
			test(`${variant} × ${tone} sets the tone class and --btn-tone`, () => {
				const screen = render(() => (
					<Button variant={variant} tone={tone}>
						go
					</Button>
				));
				const button = screen.getByRole("button", { name: "go" });
				expect(button.classList.contains(`btn-${variant}`)).toBe(true);
				expect(button.classList.contains(`btn-tone-${tone}`)).toBe(true);
				expect(button.style.getPropertyValue("--btn-tone")).toBe(toneColors[tone]);
			});
		}
	}

	test("tone merges with a caller style object", () => {
		const screen = render(() => (
			<Button variant="primary" tone="error" style={{ "min-width": "120px" }}>
				go
			</Button>
		));
		const button = screen.getByRole("button", { name: "go" });
		expect(button.style.getPropertyValue("min-width")).toBe("120px");
		expect(button.style.getPropertyValue("--btn-tone")).toBe("var(--error-fg)");
	});

	test("loading sets aria-busy, disables, and keeps the label in place", () => {
		const screen = render(() => (
			<Button variant="primary" loading>
				saving
			</Button>
		));
		const button = screen.getByRole("button", { name: "saving" });
		expect(button.getAttribute("aria-busy")).toBe("true");
		expect(button.hasAttribute("disabled")).toBe(true);
		expect(button.classList.contains("btn-loading")).toBe(true);
		expect(screen.getByText("saving").classList.contains("btn-label")).toBe(true);
		expect(button.querySelector(".btn-spinner")).not.toBeNull();
	});

	test("not loading has no aria-busy and no spinner", () => {
		const screen = render(() => <Button variant="secondary">cancel</Button>);
		const button = screen.getByRole("button", { name: "cancel" });
		expect(button.hasAttribute("aria-busy")).toBe(false);
		expect(button.querySelector(".btn-spinner")).toBeNull();
	});

	test("icon button uses label as its accessible name", () => {
		const screen = render(() => (
			<Button variant="ghost" icon label="add item">
				+
			</Button>
		));
		const button = screen.getByRole("button", { name: "add item" });
		expect(button.classList.contains("btn-icon")).toBe(true);
	});

	test("size classes", () => {
		const screen = render(() => (
			<>
				<Button variant="primary" size="sm">
					small
				</Button>
				<Button variant="primary" size="lg">
					large
				</Button>
			</>
		));
		expect(screen.getByRole("button", { name: "small" }).classList.contains("btn-sm")).toBe(true);
		expect(screen.getByRole("button", { name: "large" }).classList.contains("btn-lg")).toBe(true);
	});
});

describe("Button pressed", () => {
	test("pressed={true} renders aria-pressed true", () => {
		const screen = render(() => (
			<Button variant="ghost" pressed={true}>
				follow
			</Button>
		));
		expect(screen.getByRole("button", { name: "follow" }).getAttribute("aria-pressed")).toBe("true");
	});

	test("pressed={false} renders aria-pressed false", () => {
		const screen = render(() => (
			<Button variant="ghost" pressed={false}>
				follow
			</Button>
		));
		expect(screen.getByRole("button", { name: "follow" }).getAttribute("aria-pressed")).toBe("false");
	});

	test("no pressed prop renders no aria-pressed attribute", () => {
		const screen = render(() => <Button variant="secondary">cancel</Button>);
		expect(screen.getByRole("button", { name: "cancel" }).hasAttribute("aria-pressed")).toBe(false);
	});

	test("a raw aria-pressed passes through when pressed is omitted", () => {
		const screen = render(() => (
			<Button variant="ghost" aria-pressed="true">
				follow
			</Button>
		));
		expect(screen.getByRole("button", { name: "follow" }).getAttribute("aria-pressed")).toBe("true");
	});

	test("a pressed prop wins over a raw aria-pressed", () => {
		const screen = render(() => (
			<Button variant="ghost" pressed={false} aria-pressed="true">
				follow
			</Button>
		));
		expect(screen.getByRole("button", { name: "follow" }).getAttribute("aria-pressed")).toBe("false");
	});
});
