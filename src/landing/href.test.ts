import { describe, expect, test } from "bun:test";
import { arrow, external, href, join_base } from "./href";

describe("external", () => {
	test("is true for links with a scheme and protocol-relative links", () => {
		const links = ["https://example.com", "HTTP://example.com", "//cdn.example.com", "mailto:a@example.com"];
		for (const link of links) expect(external(link)).toBe(true);
	});

	test("is false for paths, hashes, queries and relative links", () => {
		const links = ["", "/", "guides/forms", "/ui/guides", "#install", "?tab=2", "./a", "../b", "a/b:c"];
		for (const link of links) expect(external(link)).toBe(false);
	});
});

describe("arrow", () => {
	test("points down within the page, out of the site, or onward inside it", () => {
		expect(arrow("#first-run")).toBe("arrow-down");
		expect(arrow("https://github.com/f0rbit/ui")).toBe("arrow-up-right");
		expect(arrow("guides/forms#top")).toBe("arrow-right");
		expect(arrow("")).toBe("arrow-right");
	});
});

describe("join_base", () => {
	test.each(["/ui", "/ui/"])("prefixes base %s with or without a leading slash", (base) => {
		expect(join_base(base, "guides/forms")).toBe("/ui/guides/forms");
		expect(join_base(base, "/guides/forms")).toBe("/ui/guides/forms");
		expect(join_base(base, "guides/forms/")).toBe("/ui/guides/forms/");
		expect(join_base(base, "llms.txt")).toBe("/ui/llms.txt");
	});

	test("handles the root base", () => {
		expect(join_base("/", "guides/forms")).toBe("/guides/forms");
		expect(join_base("/", "/guides/forms")).toBe("/guides/forms");
		expect(join_base("/", "")).toBe("/");
		expect(join_base("/", "/")).toBe("/");
	});

	test.each(["/ui", "/ui/"])("points an empty path at the home of base %s", (base) => {
		expect(join_base(base, "")).toBe("/ui/");
		expect(join_base(base, "/")).toBe("/ui/");
	});

	test.each(["/ui", "/ui/"])("does not prefix twice under base %s", (base) => {
		for (const path of ["/ui", "/ui/", "/ui/guides", "/ui?q=1", "/ui#top"]) expect(join_base(base, path)).toBe(path);
	});

	test("prefixes paths that only start with the base's letters", () => {
		expect(join_base("/ui", "/ui-kit")).toBe("/ui/ui-kit");
		expect(join_base("/ui", "ui/kit")).toBe("/ui/ui/kit");
	});

	test("leaves external, hash, query and relative links alone", () => {
		const links = [
			"https://example.com/a",
			"HTTP://example.com",
			"//cdn.example.com/x.js",
			"mailto:someone@example.com",
			"tel:+1555",
			"#install",
			"?tab=2",
			"./sibling",
			"../up",
		];
		for (const link of links) expect(join_base("/ui/", link)).toBe(link);
	});
});

describe("href", () => {
	test("joins the build's base", () => {
		const base = import.meta.env.BASE_URL ?? "/";
		expect(href("guides")).toBe(join_base(base, "guides"));
		expect(href("#top")).toBe("#top");
	});
});
