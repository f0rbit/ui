/**
 * The API table. `reference/api` has tables with their own filters. `reference/groups` has one
 * `ApiFilter` over three grouped tables; the last is `client:visible` and more than a screen below.
 */
import type { Locator, Page } from "playwright";
import type { Check, OpenPage } from "../check";

const OWN = "reference/api/";
const GROUPED = "reference/groups/";
const SIGNATURES = ["closeRun(run: Run): void", "openRun(name: string): Run", "retries: 3", "—"];
const LONG = [
	"Readonly<Record<AVeryLongTypeNameWithoutAnySpacesAtAllThatCannotWrapNaturally,ReadonlyArray<AnotherVeryLongTypeName>>>",
	'(grid: Grid, resolve: (cell: Cell) => boolean | null, opts?: Record<"wall" | "floor", Array<string>>) => System',
];
const SORTED = ["closeRun", "openRun", "retries", "Run"];
const ROOT = ["Engine", "maxEntities", "startEngine"];
const LIGHT = ["dimLight", "LightOptions", "makeLight"];
const TILES = ["autotile", "makeTileSystem", "TileOptions"];
const EMPTY = "No matching exports.";

const address = (base_url: string, path: string) => new URL(path, base_url.replace(/\/?$/, "/")).href;

const expect = (ok: boolean, message: string): readonly string[] => (ok ? [] : [message]);

const same = (label: string, actual: unknown, wanted: unknown) =>
	expect(
		JSON.stringify(actual) === JSON.stringify(wanted),
		`${label}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(wanted)}`,
	);

const visit = async (open: OpenPage, url: string, options?: Parameters<OpenPage>[0]) => {
	const page = await open({ reducedMotion: "reduce", ...options });
	page.setDefaultTimeout(10_000);
	await page.goto(url, { waitUntil: "networkidle" });
	return page;
};

const hydrated = (page: Page, waiting = 0) =>
	page.waitForFunction((count) => document.querySelectorAll("astro-island[ssr]").length === count, waiting);

/** The first table after a heading. */
const under = (page: Page, heading: string) =>
	page.locator(
		`xpath=//h2[normalize-space()="${heading}"]/following::div[contains(concat(" ", normalize-space(@class), " "), " docs-api ")][1]`,
	);

const bar = (page: Page) => page.locator(".docs-api-controls");

const names = (table: Locator) => table.locator(".docs-api-name").allInnerTexts();

const overflow = (page: Page) =>
	page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const settle = (page: Page) => page.waitForTimeout(150);

const focused = (input: Locator) => input.evaluate((node) => node === document.activeElement);

const duplicateIds = (page: Page) =>
	page.evaluate(() => {
		const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
		return ids.filter((id, index) => ids.indexOf(id) !== index);
	});

const sized = (width: number, script: boolean) => ({
	viewport: { width, height: 800 },
	javaScriptEnabled: script,
});

const described = (width: number, script: boolean) => `${String(width)}px${script ? "" : " without JavaScript"}`;

const served = async (open: OpenPage, base_url: string, width: number, script: boolean) => {
	const page = await visit(open, address(base_url, OWN), sized(width, script));
	if (script) await hydrated(page);
	const label = described(width, script);
	const first = under(page, "Functions");
	const empty = under(page, "Nothing yet");
	const long = under(page, "Long signatures");
	const controls = await first.locator(".docs-api-controls").isVisible();
	return [
		...same(`${label}: rows`, await names(first), SORTED),
		...same(`${label}: signatures`, await first.locator(".docs-api-signature").allInnerTexts(), SIGNATURES),
		...same(`${label}: long signatures`, await long.locator(".docs-api-signature").allTextContents(), LONG),
		...same(`${label}: duplicate ids`, await duplicateIds(page), []),
		...expect((await empty.innerText()).includes("No exports."), `${label}: the empty list has no empty state`),
		...expect((await empty.locator("input, button").count()) === 0, `${label}: the empty list has controls`),
		...expect(controls === script, `${label}: the filters are ${controls ? "shown" : "hidden"}`),
		...expect((await overflow(page)) <= 0, `${label}: the page scrolls sideways`),
	];
};

const rowsByGroup = async (page: Page) => [
	await names(under(page, "Root")),
	await names(under(page, "Light")),
	await names(under(page, "Tiles")),
];

/** The grouped page, once the filter and the two `client:load` tables have hydrated. */
const visitGroups = async (open: OpenPage, base_url: string, width = 1280) => {
	const page = await visit(open, address(base_url, GROUPED), sized(width, true));
	await hydrated(page, 1);
	await bar(page).getByText("9 of 9 exports").waitFor();
	return page;
};

const servedGroups = async (open: OpenPage, base_url: string, width: number, script: boolean) => {
	const page = script
		? await visitGroups(open, base_url, width)
		: await visit(open, address(base_url, GROUPED), sized(width, false));
	const label = `groups at ${described(width, script)}`;
	const controls = await bar(page).isVisible();
	return [
		...same(`${label}: rows`, await rowsByGroup(page), [ROOT, LIGHT, TILES]),
		...same(`${label}: filter bars`, await bar(page).count(), 1),
		...same(`${label}: tables' own controls`, await page.locator(".docs-api input, .docs-api select").count(), 0),
		...expect(controls === script, `${label}: the filter is ${controls ? "shown" : "hidden"}`),
		...expect((await overflow(page)) <= 0, `${label}: the page scrolls sideways`),
	];
};

const shared = async (open: OpenPage, base_url: string) => {
	const page = await visitGroups(open, base_url);
	const modules = await page
		.locator("astro-island")
		.evaluateAll((islands) => [...new Set(islands.map((island) => island.getAttribute("component-url")))]);
	const options = (name: string) => bar(page).getByRole("combobox", { name }).locator("option").allTextContents();
	return [
		...same("modules behind the islands", modules.length, 1),
		...same("subpath options", await options("Subpath"), ["All subpaths", "kit", "kit/light", "kit/tiles"]),
		...same("kind options", await options("Kind"), ["All kinds", "constant", "factory", "function", "type"]),
	];
};

const lateTable = async (open: OpenPage, base_url: string) => {
	const page = await visitGroups(open, base_url);
	await bar(page).getByRole("searchbox").fill("grid: grid");
	await settle(page);
	const count = await bar(page).getByRole("status").innerText();
	const unhydrated = await page.locator("astro-island[ssr]").count();
	await under(page, "Tiles").scrollIntoViewIfNeeded();
	await hydrated(page);
	await settle(page);
	return [
		...same("search by signature", count, "2 of 9 exports"),
		...same("tables still to hydrate while filtering", unhydrated, 1),
		...same("rows once every table has hydrated", await rowsByGroup(page), [[], ["makeLight"], ["TileOptions"]]),
	];
};

const acrossGroups = async (open: OpenPage, base_url: string) => {
	const page = await visitGroups(open, base_url);
	const controls = bar(page);
	const input = controls.getByRole("searchbox", { name: "Filter exports" });
	const subpath = controls.getByRole("combobox", { name: "Subpath" });
	const kind = controls.getByRole("combobox", { name: "Kind" });
	const state = async () => {
		await settle(page);
		return [await controls.getByRole("status").innerText(), await rowsByGroup(page)];
	};
	await under(page, "Tiles").scrollIntoViewIfNeeded();
	await hydrated(page);
	await input.fill("LIGHT");
	const byText = await state();
	const emptied = await under(page, "Root").innerText();
	const quiet = await controls.innerText();
	await input.fill("");
	await subpath.selectOption("kit/tiles");
	const bySubpath = await state();
	await kind.selectOption("type");
	const byBoth = await state();
	await input.fill("quetzal");
	const none = await state();
	const notice = await controls.innerText();
	await controls.getByRole("button", { name: "Clear filters" }).click();
	const restored = await state();
	const values = [await input.inputValue(), await subpath.inputValue(), await kind.inputValue()];
	const refocused = await focused(input);
	await kind.selectOption("constant");
	const byKind = await state();
	await controls.getByRole("button", { name: "Clear", exact: true }).click();
	const cleared = await state();
	const all = ["9 of 9 exports", [ROOT, LIGHT, TILES]];
	return [
		...same("filter across groups", byText, ["3 of 9 exports", [[], LIGHT, []]]),
		...expect(emptied.includes(EMPTY), "a group with no matches has no empty line"),
		...expect(!quiet.includes(EMPTY), "the filter bar reports no matches while there are some"),
		...same("subpath", bySubpath, ["3 of 9 exports", [[], [], TILES]]),
		...same("subpath and kind", byBoth, ["1 of 9 exports", [[], [], ["TileOptions"]]]),
		...same("nothing anywhere", none, ["0 of 9 exports", [[], [], []]]),
		...expect(notice.includes(EMPTY), "nothing matches, and the filter bar doesn't say so"),
		...same("Clear filters", restored, all),
		...same("the controls after clearing", values, ["", "", ""]),
		...expect(refocused, "clearing did not move focus to the filter"),
		...same("kind", byKind, ["1 of 9 exports", [["maxEntities"], [], []]]),
		...same("Clear", cleared, all),
	];
};

const outlineLink = async (open: OpenPage, base_url: string) => {
	const page = await visitGroups(open, base_url);
	await bar(page).getByRole("searchbox").fill("light");
	await settle(page);
	await page.click("details[data-docs-outline] summary");
	await page.locator("details[data-docs-outline] a", { hasText: "Tiles" }).click();
	await hydrated(page);
	await page.waitForTimeout(1000);
	const top = await page
		.getByRole("heading", { name: "Tiles", exact: true })
		.evaluate((node) => node.getBoundingClientRect().top);
	return [
		...expect(top >= 0 && top < 800, `the outline link left its heading at ${String(top)}px`),
		...expect((await under(page, "Tiles").innerText()).includes(EMPTY), "the linked group has no empty line"),
	];
};

const filtering = async (open: OpenPage, base_url: string) => {
	const page = await visit(open, address(base_url, OWN));
	await hydrated(page);
	const first = under(page, "Functions");
	const input = first.getByRole("searchbox", { name: "Filter exports" });
	const status = first.getByRole("status");
	const filtered = async (query: string) => {
		await input.fill(query);
		await settle(page);
		return [await names(first), await status.innerText()];
	};
	const byName = await filtered("OPENRUN");
	const byKind = await filtered("constant");
	const byDescription = await filtered("ends a");
	const bySignature = await filtered("(name");
	const byDash = await filtered("—");
	const none = await filtered("quetzal");
	const notice = await first.innerText();
	const otherRows = await names(under(page, "Long signatures"));
	await first.getByRole("button", { name: "Clear filters" }).click();
	await settle(page);
	const restored = await names(first);
	const value = await input.inputValue();
	const refocused = await focused(input);
	await first.getByRole("combobox", { name: "Kind" }).selectOption("type");
	await settle(page);
	const selected = await names(first);
	await first.getByRole("button", { name: "Clear", exact: true }).click();
	await settle(page);
	const cleared = await names(first);
	return [
		...same("filter by name", byName, [["openRun"], "1 of 4 exports"]),
		...same("filter by kind", byKind, [["retries"], "1 of 4 exports"]),
		...same("filter by description", byDescription, [["closeRun"], "1 of 4 exports"]),
		...same("filter by signature", bySignature, [["openRun"], "1 of 4 exports"]),
		...same("the dash of a missing signature", byDash, [[], "0 of 4 exports"]),
		...same("no matches", none, [[], "0 of 4 exports"]),
		...expect(notice.includes(EMPTY), "no matches: no empty state"),
		...same("the other table's rows", otherRows.length, LONG.length),
		...same("Clear filters", restored, SORTED),
		...same("the filter after clearing", value, ""),
		...expect(refocused, "clearing did not move focus to the filter"),
		...same("the kind select", selected, ["Run"]),
		...same("Clear", cleared, SORTED),
	];
};

const sorting = async (open: OpenPage, base_url: string, width: number) => {
	const page = await visit(open, address(base_url, OWN), sized(width, true));
	await hydrated(page);
	const first = under(page, "Functions");
	const headers = () => first.locator("th").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-sort")));
	const before = await headers();
	await first.getByRole("button", { name: "Name" }).focus();
	await page.keyboard.press("Enter");
	await settle(page);
	const reversed = await names(first);
	const descending = await headers();
	await page.keyboard.press("Tab");
	await page.keyboard.press("Space");
	await settle(page);
	const byKind = await names(first);
	const kind = await headers();
	const label = `sorting at ${String(width)}px`;
	return [
		...same(`${label}: initial`, before, ["ascending", null, null]),
		...same(`${label}: Name pressed`, descending, ["descending", null, null]),
		...same(`${label}: reversed rows`, reversed, SORTED.toReversed()),
		...same(`${label}: Kind pressed`, kind, [null, "ascending", null]),
		...same(`${label}: rows by kind`, byKind.slice(0, 1), ["retries"]),
	];
};

type Pagefind = {
	search: (query: string) => Promise<{ results: { data: () => Promise<{ content: string }> }[] }>;
};

const indexed = async (open: OpenPage, base_url: string) => {
	const page = await visit(open, address(base_url, OWN));
	const content = await page.evaluate(
		async (url) => {
			const pagefind = (await import(url)) as Pagefind;
			const found = await pagefind.search("retried");
			const pages = await Promise.all(found.results.map((hit) => hit.data()));
			return pages.map((data) => data.content).join("\n");
		},
		address(base_url, "pagefind/pagefind.js"),
	);
	return [
		...expect(content.includes("closeRun(run: Run): void"), "the signatures are not in the search index"),
		...expect(!content.includes("All kinds"), "the filter controls are in the search index"),
	];
};

const attempt = (name: string, run: Promise<readonly string[]>) =>
	run.then(
		(failures) => failures,
		(error: unknown) => [`${name}: ${String(error)}`],
	);

const check: Check = async (open, base_url) => {
	const pages = [1280, 390].flatMap((width) =>
		[true, false].flatMap((script) => [
			attempt(described(width, script), served(open, base_url, width, script)),
			attempt(`groups at ${described(width, script)}`, servedGroups(open, base_url, width, script)),
		]),
	);
	const results = await Promise.all([
		...pages,
		attempt("shared state", shared(open, base_url)),
		attempt("late table", lateTable(open, base_url)),
		attempt("across groups", acrossGroups(open, base_url)),
		attempt("outline link", outlineLink(open, base_url)),
		attempt("filtering", filtering(open, base_url)),
		attempt("sorting at 1280px", sorting(open, base_url, 1280)),
		attempt("sorting at 390px", sorting(open, base_url, 390)),
		attempt("search index", indexed(open, base_url)),
	]);
	return results.flat();
};

export default check;
