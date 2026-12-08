import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { tokens } from "./tokens";

// happy-dom has no layout, so the size ladder is checked from the CSS + tokens directly.
const css = readFileSync(new URL("components/button.css", import.meta.url), "utf8");
const BORDER_PX = 2;

const ruleBody = (selector: string): string => {
	const start = css.indexOf(`\n${selector} {`);
	expect(start).toBeGreaterThan(-1);
	return css.slice(start, css.indexOf("\n}", start));
};

const declaration = (selector: string, property: string): string =>
	new RegExp(`\\n\\t${property}: ([^;]+);`).exec(ruleBody(selector))?.[1] ?? "";

const px = (value: string): number => {
	const resolved = value.replace(
		/var\((--[\w-]+)\)/,
		(_, name: string) => tokens.light[name as keyof typeof tokens.light],
	);
	return Number.parseFloat(resolved) * (resolved.endsWith("rem") ? 16 : 1);
};

// Text button height: vertical padding (.btn trims 2px off the bottom; a size's padding shorthand resets it),
// line height and the 1px border top + bottom.
const textHeight = (size_selector: string | undefined, line_height: string): number => {
	const padding =
		declaration(size_selector ?? ".btn", "padding")
			.split(" ")
			.at(0) ?? "";
	const top = px(padding);
	const bottom = size_selector ? top : top - 2;
	return top + bottom + px(line_height) + BORDER_PX;
};

const iconSize = (selector: string): number => px(declaration(selector, "--btn-icon-size"));

describe("button size ladder", () => {
	const text = {
		sm: textHeight(".btn-sm", "var(--text-sm-lh)"),
		md: textHeight(undefined, "var(--text-sm-lh)"),
		lg: textHeight(".btn-lg", "var(--text-base-lh)"),
	};
	const icon = { sm: iconSize(".btn-icon.btn-sm"), md: iconSize(".btn-icon"), lg: iconSize(".btn-icon.btn-lg") };

	test("the text ladder is 30 / 32 / 38", () => {
		expect(text).toEqual({ sm: 30, md: 32, lg: 38 });
	});

	test("each icon button is a square exactly as tall as the text button of its size", () => {
		expect(icon).toEqual(text);
		expect(declaration(".btn-icon", "width")).toBe("var(--btn-icon-size)");
		expect(declaration(".btn-icon", "height")).toBe("var(--btn-icon-size)");
	});

	test("the lg icon scales up with the larger button (1.25em of the 16px lg font = 20px)", () => {
		expect(declaration(".btn-icon.btn-lg .btn-label > svg", "width")).toBe("1.25em");
	});
});
