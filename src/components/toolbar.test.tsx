import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render, within } from "@solidjs/testing-library";
import { Button } from "./button";
import { Dropdown, DropdownItem, DropdownMenu } from "./dropdown";
import { Toolbar, ToolbarSeparator } from "./toolbar";

afterEach(cleanup);

const noop = () => undefined;

const keyDown = (el: Element, key: string) => fireEvent.keyDown(el, { key });

const active = () => document.activeElement;

/** Focusable entries in DOM order: one, two (disabled, never touched), three, link. */
const basicToolbar = () => ({
	screen: render(() => (
		<Toolbar label="Format">
			<button type="button">one</button>
			<button type="button" disabled>
				two
			</button>
			<button type="button">three</button>
			<a href="#alpha">link</a>
		</Toolbar>
	)),
});

describe("Toolbar", () => {
	test("renders role=toolbar with the required label and an aria-orientation only when vertical", () => {
		const { screen } = basicToolbar();
		const bar = screen.getByRole("toolbar", { name: "Format" });
		expect(bar.tagName).toBe("DIV");
		expect(bar.classList.contains("toolbar")).toBe(true);
		expect(bar.getAttribute("aria-orientation")).toBeNull();

		const vertical = render(() => (
			<Toolbar label="Layers" orientation="vertical">
				<button type="button">one</button>
			</Toolbar>
		));
		const vbar = vertical.getByRole("toolbar", { name: "Layers" });
		expect(vbar.classList.contains("toolbar-vertical")).toBe(true);
		expect(vbar.getAttribute("aria-orientation")).toBe("vertical");
	});

	test("a single tab stop: the first enabled entry keeps tabindex 0, the rest go -1, disabled entries are untouched", async () => {
		const { screen } = basicToolbar();
		await Promise.resolve();
		expect(screen.getByRole("button", { name: "one" }).getAttribute("tabindex")).toBe("0");
		expect(screen.getByRole("button", { name: "two" }).getAttribute("tabindex")).toBeNull();
		expect(screen.getByRole("button", { name: "three" }).getAttribute("tabindex")).toBe("-1");
		expect(screen.getByRole("link", { name: "link" }).getAttribute("tabindex")).toBe("-1");
	});

	test("arrows skip disabled entries and wrap", () => {
		const { screen } = basicToolbar();
		const one = screen.getByRole("button", { name: "one" });
		const three = screen.getByRole("button", { name: "three" });
		const link = screen.getByRole("link", { name: "link" });

		one.focus();
		keyDown(one, "ArrowRight");
		expect(active()).toBe(three);
		keyDown(three, "ArrowRight");
		expect(active()).toBe(link);
		keyDown(link, "ArrowRight");
		expect(active()).toBe(one);

		keyDown(one, "ArrowLeft");
		expect(active()).toBe(link);
	});

	test("Home and End jump to the enabled ends", () => {
		const { screen } = basicToolbar();
		const link = screen.getByRole("link", { name: "link" });
		const one = screen.getByRole("button", { name: "one" });
		link.focus();
		keyDown(link, "Home");
		expect(active()).toBe(one);
		keyDown(one, "End");
		expect(active()).toBe(link);
	});

	test("vertical orientation uses ArrowUp/ArrowDown and ignores ArrowLeft/ArrowRight", () => {
		const screen = render(() => (
			<Toolbar label="Layers" orientation="vertical">
				<button type="button">one</button>
				<button type="button" disabled>
					two
				</button>
				<button type="button">three</button>
			</Toolbar>
		));
		const one = screen.getByRole("button", { name: "one" });
		const three = screen.getByRole("button", { name: "three" });

		one.focus();
		keyDown(one, "ArrowDown");
		expect(active()).toBe(three);
		keyDown(three, "ArrowUp");
		expect(active()).toBe(one);
		keyDown(one, "ArrowUp");
		expect(active()).toBe(three);

		const right = new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true });
		three.dispatchEvent(right);
		expect(right.defaultPrevented).toBe(false);
		expect(active()).toBe(three);
	});

	test("focus moves the tab stop: the focused entry becomes tabindex 0", () => {
		const { screen } = basicToolbar();
		const link = screen.getByRole("link", { name: "link" });
		link.focus();
		fireEvent(link, new FocusEvent("focusin", { bubbles: true }));

		expect(link.getAttribute("tabindex")).toBe("0");
		expect(screen.getByRole("button", { name: "one" }).getAttribute("tabindex")).toBe("-1");
	});

	test("arrows typed in a text input do not move focus", () => {
		const screen = render(() => (
			<Toolbar label="Composer">
				<input aria-label="filter" />
				<button type="button">after</button>
			</Toolbar>
		));
		const field = screen.getByRole("textbox", { name: "filter" });
		field.focus();
		keyDown(field, "ArrowRight");
		expect(active()).toBe(field);
		const after = screen.getByRole("button", { name: "after" });
		expect(active()).not.toBe(after);
	});

	test("a Dropdown trigger opens on ArrowDown; menu items never join the roving set", async () => {
		const screen = render(() => (
			<Toolbar label="Actions">
				<Dropdown
					trigger={(p) => (
						<button type="button" {...p}>
							menu
						</button>
					)}
				>
					<DropdownMenu>
						<DropdownItem onClick={noop}>one</DropdownItem>
						<DropdownItem disabled>two</DropdownItem>
					</DropdownMenu>
				</Dropdown>
				<button type="button">after</button>
			</Toolbar>
		));
		const trigger = screen.getByRole("button", { name: "menu" });
		const after = screen.getByRole("button", { name: "after" });
		await Promise.resolve();
		expect(trigger.getAttribute("tabindex")).toBe("0");
		expect(after.getAttribute("tabindex")).toBe("-1");

		trigger.focus();
		keyDown(trigger, "ArrowRight");
		expect(active()).toBe(after);

		trigger.focus();
		keyDown(trigger, "ArrowDown");
		const first = within(screen.baseElement).getByRole("menuitem", { name: "one" });
		expect(active()).toBe(first);
		expect(trigger.getAttribute("tabindex")).toBe("0");
		expect(first.getAttribute("tabindex")).toBe("-1");

		keyDown(first, "ArrowRight");
		expect(active()).toBe(first);
	});

	test("Button runs are entries, including a pressed toggle; a disabled Button is skipped", async () => {
		const screen = render(() => (
			<Toolbar label="Styles">
				<Button variant="secondary" pressed>
					bold
				</Button>
				<Button variant="secondary" disabled>
					italic
				</Button>
				<Button variant="secondary">underline</Button>
			</Toolbar>
		));
		const bold = screen.getByRole("button", { name: "bold" });
		const underline = screen.getByRole("button", { name: "underline" });
		await Promise.resolve();
		bold.focus();

		expect(bold.getAttribute("aria-pressed")).toBe("true");
		expect(bold.getAttribute("tabindex")).toBe("0");
		expect(screen.getByRole("button", { name: "italic" }).getAttribute("tabindex")).toBeNull();
		expect(underline.getAttribute("tabindex")).toBe("-1");

		keyDown(bold, "ArrowRight");
		expect(active()).toBe(underline);
	});

	test("ToolbarSeparator renders a vertical Separator", () => {
		const screen = render(() => (
			<Toolbar label="Sep">
				<button type="button">one</button>
				<ToolbarSeparator />
				<button type="button">two</button>
			</Toolbar>
		));
		const separator = screen.container.querySelector(".toolbar-separator");
		expect(separator?.classList.contains("separator")).toBe(true);
		expect(separator?.classList.contains("separator-vertical")).toBe(true);
		expect(separator?.getAttribute("role")).toBe("none");
		expect(separator?.getAttribute("aria-hidden")).toBe("true");
	});
});
