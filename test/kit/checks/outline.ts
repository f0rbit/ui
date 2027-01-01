/**
 * The outline under the page title. Fixture needs are listed in FIXTURE below.
 */
import type { Page } from "playwright";
import type { Check, OpenPage } from "../check";

const FIXTURE = {
	/** h2 and h3 headings, each section taller than a screen. */
	long: "guides/long/",
	/** Id of a heading with at least a screen of content below it. */
	heading: "describing-a-run",
	/** A word in the long page's body. */
	word: "quokka",
	/** A page with text and no headings. */
	bare: "guides/no-headings/",
	/** A page with headings and `tableOfContents: false`. */
	off: "guides/no-outline/",
};

const outline = "details[data-docs-outline]";
const link = `${outline} a[href="#${FIXTURE.heading}"]`;

const address = (base_url: string, path: string) => new URL(path, base_url.replace(/\/?$/, "/")).href;

const expect = (ok: boolean, message: string): readonly string[] => (ok ? [] : [message]);

const visit = async (open: OpenPage, url: string, options?: Parameters<OpenPage>[0]) => {
	const page = await open(options);
	page.setDefaultTimeout(10_000);
	await page.goto(url, { waitUntil: "networkidle" });
	return page;
};

// How far below the sticky header the heading landed.
const gap = (page: Page) =>
	page.evaluate((id) => {
		const header = document.querySelector("header")?.getBoundingClientRect().bottom ?? Number.NaN;
		const top = document.getElementById(id)?.getBoundingClientRect().top ?? Number.NaN;
		return top - header;
	}, FIXTURE.heading);

const atWidth = async (open: OpenPage, base_url: string, width: number, script: boolean) => {
	const page = await visit(open, address(base_url, FIXTURE.long), {
		viewport: { width, height: 800 },
		javaScriptEnabled: script,
		reducedMotion: "reduce",
	});
	const count = await page.locator(outline).count();
	const closed = await page.evaluate((selector) => !document.querySelector(selector)?.hasAttribute("open"), outline);
	const others = await page.locator("mobile-starlight-toc, .right-sidebar-container, starlight-toc").count();
	const ignored = await page.locator(`${outline}[data-pagefind-ignore]`).count();
	const overview = await page.locator(`${outline} a[href="#_top"]`).count();
	const skipTarget = await page.locator("h1#_top").count();
	await page.click(`${outline} summary`);
	await page.click(link);
	await page.waitForTimeout(1000);
	const below = await gap(page);
	if (script) await page.waitForSelector(`${link}[aria-current="true"]`);
	const label = `${String(width)}px${script ? "" : " without JavaScript"}`;
	return [
		...expect(count === 1, `${label}: ${String(count)} outlines`),
		...expect(closed, `${label}: the outline is open on load`),
		...expect(others === 1, `${label}: ${String(others)} tables of contents, expected only the outline's`),
		...expect(overview === 0, `${label}: the outline lists the page title`),
		...expect(skipTarget === 1, `${label}: the skip link's target is gone`),
		...expect(ignored === 1, `${label}: the outline is not excluded from search`),
		...expect(below >= 0 && below <= 48, `${label}: the heading landed ${String(below)}px below the header`),
	];
};

const absent = async (open: OpenPage, base_url: string, path: string) => {
	const page = await visit(open, address(base_url, path));
	const count = await page.locator(`${outline}, mobile-starlight-toc, starlight-toc`).count();
	return expect(count === 0, `${path}: has an outline`);
};

type Pagefind = {
	search: (query: string) => Promise<{ results: { data: () => Promise<{ content: string }> }[] }>;
};

const notIndexed = async (open: OpenPage, base_url: string) => {
	const page = await visit(open, address(base_url, FIXTURE.long));
	const contents = await page.evaluate(
		async (args) => {
			const pagefind = (await import(args.url)) as Pagefind;
			const found = await pagefind.search(args.word);
			return Promise.all(found.results.map((hit) => hit.data().then((data) => data.content)));
		},
		{ url: address(base_url, "pagefind/pagefind.js"), word: FIXTURE.word },
	);
	return [
		...expect(contents.length > 0, `search found nothing for "${FIXTURE.word}"`),
		...expect(!contents.some((content) => content.includes("On this page")), '"On this page" is in the search index'),
	];
};

const attempt = (name: string, run: Promise<readonly string[]>) =>
	run.then(
		(failures) => failures,
		(error: unknown) => [`${name}: ${String(error)}`],
	);

const check: Check = async (open, base_url) => {
	const widths = [1280, 1000, 390].flatMap((width) =>
		[true, false].map((script) =>
			attempt(`${String(width)}px, script ${String(script)}`, atWidth(open, base_url, width, script)),
		),
	);
	const results = await Promise.all([
		...widths,
		attempt("no headings", absent(open, base_url, FIXTURE.bare)),
		attempt("outline off", absent(open, base_url, FIXTURE.off)),
		attempt("search index", notIndexed(open, base_url)),
	]);
	return results.flat();
};

export default check;
