import { describe, expect, test } from "bun:test";
import { rendersLanding } from "./landing-page";

const IMPORT = 'import Landing from "@f0rbit/ui/landing/Landing.astro";';

describe("rendersLanding", () => {
	test("is true for a page that imports and renders the block, under any name", () => {
		expect(rendersLanding(`${IMPORT}\n\n<Landing>\n</Landing>`)).toBe(true);
		expect(rendersLanding("import Home from '@f0rbit/ui/landing/Landing.astro';\n\n<Home />")).toBe(true);
	});

	test("is false without both the import and the element", () => {
		expect(rendersLanding("")).toBe(false);
		expect(rendersLanding("A splash page about <Landing> blocks.")).toBe(false);
		expect(rendersLanding(`${IMPORT}\n\nNot rendered.`)).toBe(false);
	});

	test("ignores a page that only shows the code", () => {
		expect(rendersLanding(`\`\`\`mdx\n${IMPORT}\n\n<Landing />\n\`\`\``)).toBe(false);
	});
});
