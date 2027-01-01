import { describe, expect, test } from "bun:test";
import { groupPages, type GroupablePage, type Sidebar } from "../src/starlight/page-groups";

const page = (id: string, rest: Partial<GroupablePage> = {}): GroupablePage => ({
	id,
	file: id === "" ? "index" : id,
	...rest,
});

const groups = (sidebar: Sidebar, pages: readonly GroupablePage[]) =>
	groupPages(sidebar, pages).map((entry) => [entry.id, entry.group]);

describe("groupPages", () => {
	test("labels explicit slugs, shorthand strings and internal links, in sidebar order", () => {
		const sidebar: Sidebar = [
			{ label: "Start", items: [{ label: "Install", slug: "start/install" }, "start/theming"] },
			{ label: "More", items: [{ label: "Forms", link: "/guides/forms/?tab=1#top" }] },
		];
		const pages = [page("guides/forms"), page("start/theming"), page("start/install")];
		expect(groups(sidebar, pages)).toEqual([
			["start/install", "Start"],
			["start/theming", "Start"],
			["guides/forms", "More"],
		]);
	});

	test("gives nested groups the top-level label", () => {
		const sidebar: Sidebar = [{ label: "Top", items: [{ label: "Inner", items: [{ slug: "a/b" }] }] }];
		expect(groups(sidebar, [page("a/b")])).toEqual([["a/b", "Top"]]);
	});

	test("expands autogenerate folders by order then id, skipping hidden pages and lookalike folders", () => {
		const sidebar: Sidebar = [{ label: "Components", items: [{ autogenerate: { directory: "/components/" } }] }];
		const pages = [
			page("components/tabs"),
			page("components/button"),
			page("components/zed", { order: 1 }),
			page("components/secret", { hidden: true }),
			page("components-old/button"),
		];
		expect(groups(sidebar, pages)).toEqual([
			["components/zed", "Components"],
			["components/button", "Components"],
			["components/tabs", "Components"],
			["components/secret", undefined],
			["components-old/button", undefined],
		]);
	});

	test("matches autogenerate on the file path, not the slug", () => {
		const sidebar: Sidebar = [{ label: "API", items: [{ autogenerate: { directory: "API" } }] }];
		expect(groups(sidebar, [page("api/client", { file: "API/Client" })])).toEqual([["api/client", "API"]]);
	});

	test("leaves pages outside every section, and top-level links, without a group", () => {
		const sidebar: Sidebar = [
			{ slug: "about" },
			{ label: "Away", link: "https://example.com" },
			{ label: "Start", items: [{ label: "Home", link: "/" }] },
		];
		expect(groups(sidebar, [page("about"), page("other"), page("")])).toEqual([
			["", "Start"],
			["about", undefined],
			["other", undefined],
		]);
	});

	test("keeps the first section of a page listed twice", () => {
		const sidebar: Sidebar = [
			{ label: "One", items: ["a"] },
			{ label: "Two", items: ["a"] },
		];
		expect(groups(sidebar, [page("a")])).toEqual([["a", "One"]]);
	});

	test("groups by top-level folder when there is no sidebar config", () => {
		expect(groups([], [page(""), page("guides/b"), page("guides/a")])).toEqual([
			["guides/a", "guides"],
			["guides/b", "guides"],
			["", undefined],
		]);
	});
});
