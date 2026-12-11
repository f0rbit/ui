import { describe, expect, test } from "bun:test";
import { DARK_ATTRIBUTE_SELECTOR, DARK_MEDIA_SELECTOR, renderTokensCss, themedTokenNames, tokens } from "./tokens";

const blockBody = (css: string, selector: string) => {
	const start = css.indexOf(`${selector} {`);
	const end = css.indexOf("\n}", start);
	return css.slice(start + selector.length, end);
};

describe("tokens", () => {
	const css = renderTokensCss();

	test("both dark blocks are byte-equal apart from their selector", () => {
		const media = blockBody(css, DARK_MEDIA_SELECTOR);
		expect(media.length).toBeGreaterThan(0);
		expect(blockBody(css, DARK_ATTRIBUTE_SELECTOR)).toBe(media);
	});

	test("the dark blocks redeclare exactly the themed tokens", () => {
		const declared = [...blockBody(css, DARK_ATTRIBUTE_SELECTOR).matchAll(/^\t(--[\w-]+):/gm)].map((m) => m[1]);
		expect(declared).toEqual(themedTokenNames);
	});

	test("light and dark carry the same names", () => {
		expect(Object.keys(tokens.dark)).toEqual(Object.keys(tokens.light));
	});

	test("bare tone names are gone; triplets exist", () => {
		for (const tone of ["success", "error", "warning", "info", "neutral"]) {
			expect(Object.hasOwn(tokens.light, `--${tone}`)).toBe(false);
			for (const part of ["bg", "fg", "border"]) expect(Object.hasOwn(tokens.light, `--${tone}-${part}`)).toBe(true);
		}
	});

	test("dark --fg-faint is lifted to AA", () => {
		expect(tokens.dark["--fg-faint"]).toBe("oklch(68% 0.03 290)");
	});

	test("--space-ml sits between md and lg in both the tokens object and the CSS", () => {
		expect(tokens.light["--space-ml"]).toBe("1rem");
		expect(tokens.dark["--space-ml"]).toBe("1rem");
		expect(css.indexOf("--space-md: 0.75rem;")).toBeLessThan(css.indexOf("--space-ml: 1rem;"));
		expect(css.indexOf("--space-ml: 1rem;")).toBeLessThan(css.indexOf("--space-lg: 1.5rem;"));
	});

	test("--tap-target is theme-independent and rendered in the tokens CSS", () => {
		expect(tokens.light["--tap-target"]).toBe("2.75rem");
		expect(tokens.dark["--tap-target"]).toBe("2.75rem");
		expect(css).toContain("--tap-target: 2.75rem;");
		expect(themedTokenNames).not.toContain("--tap-target");
	});
});
