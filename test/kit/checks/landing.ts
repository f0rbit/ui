/**
 * The landing blocks, on `landing.mdx`: block order, one title, link arrows, code copy, and the page
 * without JavaScript and on a phone.
 */
import type { Page } from "playwright";
import type { Check, OpenPage } from "../check";

const PAGE = "landing/";
const ORDER = ["first-run", "features", "why", "subject", "next", "built", "roadmap"];
/** The command in the first step, exactly as the source has it. */
const COMMAND = "bun add @f0rbit/ui";

const PHONE = { width: 390, height: 800 };
const DESKTOP = { width: 1280, height: 800 };

const address = (base_url: string, path: string) => new URL(path, base_url.replace(/\/?$/, "/")).href;

const expect = (ok: boolean, message: string): readonly string[] => (ok ? [] : [message]);

const same = (label: string, actual: unknown, wanted: unknown) =>
	expect(
		JSON.stringify(actual) === JSON.stringify(wanted),
		`${label}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(wanted)}`,
	);

const visit = async (open: OpenPage, base_url: string, options?: Parameters<OpenPage>[0]) => {
	const page = await open({ reducedMotion: "reduce", ...options });
	page.setDefaultTimeout(10_000);
	await page.goto(address(base_url, PAGE), { waitUntil: "networkidle" });
	return page;
};

const structure = async (page: Page) => {
	const found = await page.evaluate(() => ({
		titles: document.querySelectorAll("h1").length,
		top: document.querySelector("#_top")?.closest(".landing") !== null,
		sections: [...document.querySelectorAll(".landing > section")].map((section) => section.id),
		footer: [...document.querySelectorAll(".landing, .docs-footer")].map((node) => node.classList.item(0)),
		// Backticks become code; everything else in a row's detail stays text.
		detail: [...document.querySelectorAll(".link-row-detail")]
			.filter((node) => node.textContent.includes("Sort and filter"))
			.map((node) => [node.textContent.trim(), node.querySelector("code")?.textContent, node.querySelector("b")]),
		folded: document.querySelectorAll(".landing :is(details, [hidden])").length,
		empty: [...document.querySelectorAll(".content-panel")].filter(
			(panel) => panel.getBoundingClientRect().height > 0 && !panel.querySelector(".sl-container > *"),
		).length,
		skip: document.querySelector(".sl-skip-link")?.getAttribute("href"),
	}));
	return [
		...same("h1 count", found.titles, 1),
		...expect(found.top, "the skip link's target is not the landing title"),
		...same("section order", found.sections, ORDER),
		...same("footer after the blocks", found.footer, ["landing", "docs-footer"]),
		...same("row detail", found.detail, [["Sort and filter Entry<T> <b>exports</b> & more.", "Entry<T>", null]]),
		...same("folded or hidden content", found.folded, 0),
		...same("empty title panels", found.empty, 0),
		...same("skip link", found.skip, "#_top"),
	];
};

const links = async (page: Page, base_url: string) => {
	const found = await page.$$eval(".landing a, .docs-footer a", (anchors) =>
		anchors.map((anchor) => ({
			text: anchor.textContent
				.replace(/\u2060/g, "")
				.replace(/\s+/g, " ")
				.trim(),
			href: anchor.getAttribute("href") ?? "",
			arrow: anchor.querySelector("[data-icon]")?.getAttribute("data-icon") ?? "",
			primary: anchor.classList.contains("btn-primary"),
		})),
	);
	const base = new URL(address(base_url, "")).pathname;
	const named = (start: string) => found.find((link) => link.text.startsWith(start));
	const shown = (start: string) => {
		const link = named(start);
		return link ? [link.arrow, link.href] : null;
	};
	const internal = [...new Set(found.map((link) => link.href).filter((href) => href.startsWith("/")))];
	const statuses = await Promise.all(
		internal.map(async (href) => ({ href, ok: (await page.request.get(new URL(href, page.url()).href)).ok() })),
	);
	return [
		...same("Get started", shown("Get started"), ["arrow-down", "#first-run"]),
		...expect(named("Get started")?.primary === true, '"Get started" is not the primary button'),
		...same(
			"primary buttons",
			found.filter((link) => link.primary).map((link) => link.href),
			["#first-run"],
		),
		...same("in-page link", shown("Core features"), ["arrow-down", "#features"]),
		...same("internal link", shown("Documentation"), ["arrow-right", `${base}guides/long/`]),
		...same("external link", shown("Source"), ["arrow-up-right", "https://github.com/f0rbit/ui"]),
		...same("walkthrough guide", shown("Read the full walkthrough"), ["arrow-right", `${base}guides/long/`]),
		...same("article link", shown("Read the article"), ["arrow-right", `${base}guides/long/`]),
		...same("fact link", shown("Linked term"), ["arrow-right", `${base}guides/no-headings/`]),
		...same("row link", shown("API table"), ["arrow-right", `${base}reference/api/`]),
		...statuses.flatMap(({ href, ok }) => expect(ok, `${href} did not answer`)),
	];
};

/** Narrows every link that ends in an arrow, and requires the arrow to stay on the line of the word
 * before it. Below the width of that word and the arrow the browser has to break somewhere. */
const arrowsStay = (page: Page) =>
	page.evaluate(() => {
		// A link row's arrow has a grid column of its own, and a button is one line.
		const arrowed = ".landing a:not(.btn, .link-rows a), .docs-footer a";
		return [...document.querySelectorAll<HTMLElement>(arrowed)].flatMap((link) => {
			const icon = link.querySelector("[data-icon] svg");
			const text = link.firstChild;
			if (!icon || !(text instanceof Text)) return [];
			const end = text.data.trimEnd().length;
			const word = document.createRange();
			word.setStart(text, text.data.slice(0, end).lastIndexOf(" ") + 1);
			word.setEnd(text, end);
			const floor = Math.ceil(word.getBoundingClientRect().width + icon.getBoundingClientRect().width * 2);
			const before = link.style.cssText;
			const widths = Array.from({ length: Math.max(0, Math.ceil((480 - floor) / 2)) }, (_, i) => floor + i * 2);
			const alone = widths.find((width) => {
				link.style.cssText = `display: block; width: ${String(width)}px`;
				const last = [...word.getClientRects()].at(-1);
				const box = icon.getBoundingClientRect();
				return !last || box.top >= last.bottom || box.bottom <= last.top;
			});
			link.style.cssText = before;
			return alone === undefined ? [] : [`"${link.textContent.trim()}" leaves its arrow alone at ${String(alone)}px`];
		});
	});

const copy = async (open: OpenPage, base_url: string) => {
	const page = await open({ reducedMotion: "reduce", viewport: DESKTOP });
	page.setDefaultTimeout(10_000);
	// A fake clipboard: reading the real one needs permissions that not every browser has.
	await page.addInitScript(() => {
		Object.defineProperty(navigator, "clipboard", {
			value: {
				writeText: (text: string) => {
					Object.assign(window, { copied: text });
					return Promise.resolve();
				},
			},
		});
	});
	await page.goto(address(base_url, PAGE), { waitUntil: "networkidle" });
	const step = page.locator(".landing .step").first();
	// Not hovered: the button is there for touch, at the end of the title and clear of the code.
	const placed = await step.evaluate((node) => {
		const box = (selector: string) => node.querySelector(selector)?.getBoundingClientRect();
		const button = node.querySelector(".copy button");
		return {
			shown: button !== null && Number(getComputedStyle(button).opacity) > 0,
			clear: (box(".copy button")?.bottom ?? Infinity) <= (box("pre")?.top ?? 0),
		};
	});
	await step.getByRole("button").click();
	const copied = await page.evaluate(() => (window as unknown as { copied?: string }).copied);
	return [
		...same("copy button without hover", placed, { shown: true, clear: true }),
		...same("the copied command", copied, COMMAND),
	];
};

const layout = (page: Page) =>
	page.evaluate(() => {
		const [term, text, landing] = [".fact-list dt", ".fact-list dd", ".landing"].map((selector) =>
			document.querySelector(selector)?.getBoundingClientRect(),
		);
		return {
			extra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			stacked: term !== undefined && text !== undefined && term.bottom <= text.top + 1,
			width: landing?.width ?? 0,
		};
	});

const content = (page: Page) => page.locator(".landing").innerText();

const sizes = async (open: OpenPage, base_url: string, viewport: typeof PHONE) => {
	const scripted = await visit(open, base_url, { viewport });
	const plain = await visit(open, base_url, { viewport, javaScriptEnabled: false });
	const narrow = viewport.width < 600;
	const label = `${String(viewport.width)}px`;
	const found = await layout(plain);
	const [withScript, without] = await Promise.all([content(scripted), content(plain)]);
	return [
		...expect(found.extra <= 0, `${label}: scrolls ${String(found.extra)}px sideways`),
		...expect(found.stacked === narrow, `${label}: a fact's term is ${found.stacked ? "above" : "beside"} its text`),
		// Wider than the docs reading column (52rem), and within 61rem.
		...expect(narrow || (found.width > 832 && found.width <= 976), `${label}: ${String(found.width)}px wide`),
		...same(`${label}: text without JavaScript`, without.replace(/\s+/g, " "), withScript.replace(/\s+/g, " ")),
	];
};

/** Pages that are not landing pages keep Starlight's title, or their own hero's. */
const titles = async (open: OpenPage, base_url: string) => {
	const page = await open({ reducedMotion: "reduce" });
	page.setDefaultTimeout(10_000);
	await page.goto(address(base_url, "splash/"), { waitUntil: "networkidle" });
	const splash = await page.locator("h1#_top").allInnerTexts();
	// Fetched, not visited: the browser logs a console error for the 404 status.
	const missing = await (await page.request.get(address(base_url, "404.html"))).text();
	return [
		...same("splash page title", splash, ["Splash"]),
		...same("404 page titles", missing.match(/<h1[\s>]/g)?.length ?? 0, 1),
	];
};

const landing: Check = async (open, base_url) => {
	const page = await visit(open, base_url, { viewport: DESKTOP });
	return [
		...(await structure(page)),
		...(await titles(open, base_url)),
		...(await links(page, base_url)),
		...(await arrowsStay(page)),
		...(await copy(open, base_url)),
		...(await sizes(open, base_url, DESKTOP)),
		...(await sizes(open, base_url, PHONE)),
	];
};

export default landing;
