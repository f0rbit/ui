import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "../../test/solid";
import {
	IconArrowDown,
	IconArrowUp,
	IconBookmark,
	IconCalendar,
	IconCheck,
	IconChevronLeft,
	IconChevronRight,
	IconClose,
	IconCopy,
	IconExternal,
	IconLink,
	IconMinus,
	IconMoon,
	IconMore,
	IconPlus,
	IconSearch,
} from "./icon";

afterEach(cleanup);

const icons = {
	IconClose,
	IconSearch,
	IconMore,
	IconExternal,
	IconBookmark,
	IconMinus,
	IconPlus,
	IconChevronLeft,
	IconChevronRight,
	IconCalendar,
	IconArrowUp,
	IconArrowDown,
	IconCopy,
	IconLink,
	IconCheck,
	IconMoon,
};

type Screen = { container: HTMLElement };

const attrOf = (screen: Screen, name: string) => screen.container.querySelector("svg.icon")?.getAttribute(name) ?? null;

describe("Icons", () => {
	for (const [name, Icon] of Object.entries(icons)) {
		test(`${name} renders the shared svg defaults`, () => {
			const screen = render(() => <Icon />);
			expect(screen.container.querySelector("svg.icon")).not.toBeNull();
			expect(attrOf(screen, "viewBox")).toBe("0 0 24 24");
			expect(attrOf(screen, "width")).toBe("16");
			expect(attrOf(screen, "height")).toBe("16");
			expect(attrOf(screen, "fill")).toBe("none");
			expect(attrOf(screen, "stroke")).toBe("currentColor");
			expect(attrOf(screen, "stroke-width")).toBe("2");
			expect(attrOf(screen, "aria-hidden")).toBe("true");
		});
	}

	test("size sets width and height", () => {
		const screen = render(() => <IconClose size={20} />);
		expect(attrOf(screen, "width")).toBe("20");
		expect(attrOf(screen, "height")).toBe("20");
	});

	test("size accepts a css string", () => {
		const screen = render(() => <IconClose size="1em" />);
		expect(attrOf(screen, "width")).toBe("1em");
		expect(attrOf(screen, "height")).toBe("1em");
	});

	test("filled sets fill to currentColor", () => {
		const screen = render(() => <IconBookmark filled />);
		expect(attrOf(screen, "fill")).toBe("currentColor");
	});

	test("unfilled bookmark keeps fill none", () => {
		const screen = render(() => <IconBookmark />);
		expect(attrOf(screen, "fill")).toBe("none");
	});

	test("consumer class merges after icon", () => {
		const screen = render(() => <IconClose class="toolbar-icon" />);
		expect(attrOf(screen, "class")).toBe("icon toolbar-icon");
	});

	test("rest props override the defaults", () => {
		const screen = render(() => <IconClose aria-hidden="false" data-testid="x" />);
		expect(attrOf(screen, "aria-hidden")).toBe("false");
		expect(attrOf(screen, "data-testid")).toBe("x");
	});
});
