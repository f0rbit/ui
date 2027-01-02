import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "../../test/solid";
import {
	IconArrowBigUp,
	IconArrowDown,
	IconArrowLeft,
	IconArrowLeftRight,
	IconArrowRight,
	IconArrowUp,
	IconArrowUpRight,
	IconBookmark,
	IconCalendar,
	IconCheck,
	IconChevronLeft,
	IconChevronRight,
	IconClose,
	IconCommand,
	IconCopy,
	IconCornerDownLeft,
	IconExternal,
	IconFolder,
	IconInfo,
	IconLink,
	IconMinus,
	IconMoon,
	IconMore,
	IconPencil,
	IconPlus,
	IconSearch,
	IconTrash,
	IconTriangleAlert,
} from "./icon";

afterEach(cleanup);

const icons = {
	IconArrowBigUp,
	IconArrowLeft,
	IconArrowLeftRight,
	IconArrowRight,
	IconArrowUpRight,
	IconCommand,
	IconCornerDownLeft,
	IconFolder,
	IconInfo,
	IconPencil,
	IconTrash,
	IconTriangleAlert,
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
			const shapes = [...(screen.container.querySelector("svg.icon")?.children ?? [])];
			expect(shapes.length).toBeGreaterThan(0);
			expect(shapes.every((shape) => shape.namespaceURI === "http://www.w3.org/2000/svg")).toBe(true);
			expect(attrOf(screen, "viewBox")).toBe("0 0 24 24");
			expect(attrOf(screen, "width")).toBe("16");
			expect(attrOf(screen, "height")).toBe("16");
			expect(attrOf(screen, "fill")).toBe("none");
			expect(attrOf(screen, "stroke")).toBe("currentColor");
			expect(attrOf(screen, "stroke-width")).toBe("2");
			expect(attrOf(screen, "aria-hidden")).toBe("true");
		});
	}

	test("a label makes the icon a named image", () => {
		const screen = render(() => <IconCommand label="Command" />);
		expect(attrOf(screen, "role")).toBe("img");
		expect(attrOf(screen, "aria-label")).toBe("Command");
		expect(attrOf(screen, "aria-hidden")).toBeNull();
	});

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
