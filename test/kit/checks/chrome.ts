/**
 * The header, footer, theme choice and sidebar. Fixture needs are listed in FIXTURE below.
 */
import type { Page } from "playwright";
import type { BrowserName, Check, OpenPage } from "../check";

const FIXTURE = {
	/** A docs page with sidebar, header and footer. */
	start: "guides/long/",
	/** Pages that must not scroll sideways on a phone. */
	pages: ["", "guides/long/", "guides/no-headings/", "reference/tokens/"],
	/** The footer links of `astro.config.mjs`; `path` is relative to the base. */
	internal: { label: "Outline", path: "guides/long/" },
	external: { label: "GitHub", url: "https://github.com/f0rbit/ui" },
	/** `license` in the fixture's package.json. */
	licence: "MIT License",
};

const PHONE = { width: 390, height: 800 };
const DESKTOP = { width: 1280, height: 800 };

const header = "header.header";
const title = "[data-docs-title]";
const footer = ".docs-footer a";
const themeSelect = `${header} docs-theme-select select`;
const menu = ".sl-menu-button";
const sidebar = "#starlight__sidebar";

const address = (base_url: string, path: string) => new URL(path, base_url.replace(/\/?$/, "/")).href;

const expect = (ok: boolean, message: string): readonly string[] => (ok ? [] : [message]);

const visit = async (open: OpenPage, url: string, options?: Parameters<OpenPage>[0]) => {
	const page = await open({ reducedMotion: "reduce", ...options });
	page.setDefaultTimeout(10_000);
	await page.goto(url, { waitUntil: "networkidle" });
	return page;
};

const sequence = <T>(items: readonly T[], run: (item: T) => Promise<readonly string[]>) =>
	items.reduce<Promise<readonly string[]>>(
		async (done, item) => [...(await done), ...(await run(item))],
		Promise.resolve([]),
	);

const links = async (open: OpenPage, base_url: string) => {
	const page = await visit(open, address(base_url, "guides/no-headings/"), { viewport: DESKTOP });
	const base = new URL(address(base_url, "")).pathname;
	const home = await page.getAttribute(title, "href");
	const found = await page.$$eval(footer, (anchors) =>
		anchors.map((anchor) => ({
			label: anchor.textContent.replace("↗", "").trim(),
			href: anchor.getAttribute("href") ?? "",
		})),
	);
	const hrefOf = (label: string) => found.find((link) => link.label === label)?.href;
	const resolves = async (path: string | null | undefined) => {
		const response = await page.request.get(new URL(path ?? "", page.url()).href);
		return expect(response.ok(), `${String(path)} answered ${String(response.status())}`);
	};
	const internal = hrefOf(FIXTURE.internal.label);
	const text = (await page.textContent(".docs-footer")) ?? "";
	return [
		...expect(text.includes(FIXTURE.licence), `the footer does not say "${FIXTURE.licence}"`),
		...expect(home === base, `the title links to ${String(home)}, not ${base}`),
		...expect(
			internal === `${base}${FIXTURE.internal.path}`,
			`the footer's ${FIXTURE.internal.label} links to ${String(internal)}`,
		),
		...expect(hrefOf(FIXTURE.external.label) === FIXTURE.external.url, "the external footer link was rewritten"),
		...(await sequence([home, internal], resolves)),
	];
};

/** Starlight hides these words from view; the library's utilities outrank a weaker override. */
const wordShows = async (page: Page, selector: string, label: string) => {
	const width = await page.evaluate(
		(target) => document.querySelector(target)?.getBoundingClientRect().width,
		selector,
	);
	return expect((width ?? 0) > 10, `"${label}" is not visible`);
};

const words = async (open: OpenPage, base_url: string) => {
	const desktop = await visit(open, address(base_url, FIXTURE.start), { viewport: DESKTOP });
	const github = await wordShows(desktop, `${header} .social-icons .sr-only`, "GitHub");
	const list = await desktop.evaluate(() => {
		const item = document.body.appendChild(document.createElement("div"));
		item.className = "sl-markdown-content";
		item.innerHTML = "<ul><li>x</li></ul>";
		const indent = Number.parseFloat(getComputedStyle(item.querySelector("ul") ?? item).paddingInlineStart);
		item.remove();
		return indent;
	});
	const group = await desktop.locator(".docs-eyebrow").textContent();
	const phone = await visit(open, address(base_url, FIXTURE.start), { viewport: PHONE });
	const shut = await wordShows(phone, `${menu} .sr-only`, "Menu");
	await phone.click(menu);
	await phone.waitForSelector(sidebar);
	const icon = await phone.isVisible(`${sidebar} .social-icons a`);
	const close = await phone.getByRole("button", { name: "Close", exact: true }).count();
	return [
		...github,
		...shut,
		...expect(list > 10, `list markers have ${String(list)}px of room`),
		...expect(group?.trim() === "Guides", `the group above the title is "${String(group)}"`),
		...expect(icon, "390px: the open sidebar has no social link"),
		...expect(close === 1, '390px: the open menu button is not named "Close"'),
	];
};

/** Records `data-theme` at every change to the document once there is a body to paint. */
const watchTheme = (page: Page) =>
	page.addInitScript(() => {
		const seen: string[] = [];
		Object.assign(window, { themes: seen });
		new MutationObserver(() => {
			if (document.querySelector("body")) seen.push(document.documentElement.dataset.theme ?? "");
		}).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-theme"] });
	});

const theme = async (open: OpenPage, base_url: string, choice: "light" | "dark") => {
	const system = choice === "light" ? "dark" : "light";
	const page = await visit(open, address(base_url, FIXTURE.start), { viewport: DESKTOP, colorScheme: system });
	await page.selectOption(themeSelect, choice);
	await watchTheme(page);
	await page.reload({ waitUntil: "networkidle" });
	const seen = await page.evaluate(() => (window as unknown as { themes: string[] }).themes);
	const applied = await page.getAttribute("html", "data-theme");
	const selected = await page.inputValue(themeSelect);
	await page.selectOption(themeSelect, "auto");
	await page.reload({ waitUntil: "networkidle" });
	const automatic = await page.getAttribute("html", "data-theme");
	return [
		...expect(applied === choice, `${choice}: after a reload the theme is ${String(applied)}`),
		...expect(selected === choice, `${choice}: after a reload the control says ${selected}`),
		...expect(
			seen.length > 0 && seen.every((value) => value === choice),
			`${choice}: themes while loading were ${[...new Set(seen)].join(", ")}`,
		),
		...expect(automatic === system, `auto did not follow the ${system} system theme`),
	];
};

const overflow = async (page: Page, label: string) => {
	const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
	return expect(extra <= 0, `${label}: scrolls ${String(extra)}px sideways`);
};

const narrow = (open: OpenPage, base_url: string) =>
	sequence(FIXTURE.pages, async (path) => {
		const page = await visit(open, address(base_url, path), { viewport: PHONE });
		return overflow(page, `390px /${path}`);
	});

const measure = async (open: OpenPage, base_url: string) => {
	const page = await visit(open, address(base_url, FIXTURE.start), { viewport: DESKTOP });
	const widths = await page.evaluate(() => {
		const [column = 0, prose = 0] = [".sl-markdown-content", ".sl-markdown-content > p"].map(
			(selector) => document.querySelector(selector)?.getBoundingClientRect().width,
		);
		return { column, prose };
	});
	return [
		...expect(
			widths.column > 0 && widths.column <= 832.5,
			`the article column is ${String(widths.column)}px, over 52rem`,
		),
		...expect(widths.prose > 0 && widths.prose < widths.column, "prose is as wide as the whole column"),
	];
};

/** Presses `key` through the page; lists the marked header controls it landed on. */
const tabThrough = (page: Page, key: string) =>
	Array.from({ length: 25 }).reduce<Promise<{ index: string; ring: boolean }[]>>(async (done) => {
		const found = await done;
		await page.keyboard.press(key);
		const current = await page.evaluate(() => {
			const element = document.activeElement;
			if (!(element instanceof HTMLElement) || element.dataset.kitControl === undefined) return null;
			const style = getComputedStyle(element);
			const outline = style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0;
			return {
				index: element.dataset.kitControl,
				ring: outline || style.boxShadow !== "none",
			};
		});
		return current ? [...found, current] : found;
	}, Promise.resolve([]));

/** A fresh page with its visible header controls marked, so that Tab starts from the top. */
const marked = async (open: OpenPage, base_url: string, viewport: typeof PHONE) => {
	const page = await visit(open, address(base_url, FIXTURE.start), { viewport });
	await page.waitForSelector("button[data-docs-jump]:enabled");
	const names = await page.evaluate(
		(selector) =>
			[...document.querySelectorAll<HTMLElement>(selector)]
				.filter((element) => element.checkVisibility())
				.map((element, index) => {
					element.dataset.kitControl = String(index);
					return element.getAttribute("aria-label") ?? element.textContent.trim();
				}),
		`${header} :is(a[href], button, select), ${menu}`,
	);
	const selects = await page.evaluate(() =>
		[...document.querySelectorAll<HTMLElement>("select[data-kit-control]")].map((el) => el.dataset.kitControl),
	);
	return { page, names, selects };
};

/** Tabs through the page and reports header controls that are skipped or show no focus. */
const focus = async (open: OpenPage, base_url: string, viewport: typeof PHONE, browser: BrowserName) => {
	const { page, names, selects } = await marked(open, base_url, viewport);
	const label = `${String(viewport.width)}px`;
	// Safari's default: Tab passes links and buttons by, and Option+Tab reaches them.
	const safari = browser === "webkit";
	const visited = await tabThrough(page, safari ? "Alt+Tab" : "Tab");
	const plain = safari ? await tabThrough((await marked(open, base_url, viewport)).page, "Tab") : [];
	const reached = [...new Set(plain.map((entry) => entry.index))];
	return [
		...expect(
			!safari || reached.toSorted().join() === selects.toSorted().join(),
			`${label}: Safari's Tab reached header controls [${reached.join(", ")}], expected only the selects [${selects.join(", ")}]`,
		),
		...expect(names.length >= 3, `${label}: only ${String(names.length)} header controls (${names.join(", ")})`),
		...names.flatMap((name, index) => {
			const seen = visited.find((entry) => entry.index === String(index));
			if (!seen) return [`${label}: Tab never reaches "${name}"`];
			return expect(seen.ring, `${label}: "${name}" shows no focus`);
		}),
	];
};

/** Pairs of visible header controls whose boxes cross. */
const overlaps = (page: Page) =>
	page.evaluate((selector) => {
		const boxes = [...document.querySelectorAll<HTMLElement>(selector)]
			.filter((element) => element.checkVisibility())
			.map((element) => element.getBoundingClientRect());
		return boxes.flatMap((a, index) =>
			boxes
				.slice(index + 1)
				.filter((b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom && b.top < a.bottom),
		).length;
	}, `${title}, button[data-docs-jump], ${themeSelect}, ${menu}`);

const drawer = async (open: OpenPage, base_url: string, browser: BrowserName) => {
	const page = await visit(open, address(base_url, FIXTURE.start), { viewport: PHONE });
	const current = `${sidebar} a[aria-current="page"]`;
	const closed = await page.isVisible(current);
	const controls = await Promise.all([title, themeSelect, menu].map((selector) => page.isVisible(selector)));
	const crossed = await overlaps(page);
	const shut = await overflow(page, "390px, sidebar closed");
	await page.click(menu);
	await page.waitForSelector(current);
	const spare = await page.isVisible(`${sidebar} docs-theme-select`);
	const gap = await page.evaluate(
		(selectors) => {
			const bottom = document.querySelector(selectors.header)?.getBoundingClientRect().bottom ?? Number.NaN;
			const top = document.querySelector(selectors.sidebar)?.getBoundingClientRect().top ?? Number.NaN;
			return top - bottom;
		},
		{ header, sidebar },
	);
	const opened = await overflow(page, "390px, sidebar open");
	const escape = async () => {
		await page.keyboard.press("Escape");
		await page.waitForSelector(current, { state: "hidden" });
		return page.evaluate((selector) => document.activeElement?.matches(selector) === true, menu);
	};
	const focused = await escape();
	// Safari doesn't focus a button that is clicked, so only a keyboard open has focus to give back.
	const safari = browser === "webkit";
	if (safari) {
		await page.locator(menu).press("Enter");
		await page.waitForSelector(current);
	}
	const returned = safari ? await escape() : focused;
	return [
		...expect(!closed, "390px: the sidebar shows before Menu is pressed"),
		...expect(!controls.includes(false), "390px: the header lacks the title, theme control or Menu"),
		...expect(crossed === 0, `390px: ${String(crossed)} pairs of header controls overlap`),
		...expect(Math.abs(gap) <= 1, `390px: the open sidebar starts ${String(gap)}px from the header`),
		...expect(!spare, "390px: the open sidebar has a second theme control"),
		...expect(returned, "390px: Escape did not return focus to Menu"),
		...expect(focused !== safari, `390px: after a click and Escape, focus was ${focused ? "" : "not "}on Menu`),
		...shut,
		...opened,
	];
};

const attempt = (name: string, run: Promise<readonly string[]>) =>
	run.then(
		(failures) => failures,
		(error: unknown) => [`${name}: ${String(error)}`],
	);

const check: Check = async (open, base_url, browser) => {
	const results = await Promise.all([
		attempt("links", links(open, base_url)),
		attempt("words", words(open, base_url)),
		attempt("light theme", theme(open, base_url, "light")),
		attempt("dark theme", theme(open, base_url, "dark")),
		attempt("narrow", narrow(open, base_url)),
		attempt("measure", measure(open, base_url)),
		attempt("drawer", drawer(open, base_url, browser)),
	]);
	// Alone: focus belongs to one page at a time.
	const desktop = await attempt("desktop focus", focus(open, base_url, DESKTOP, browser));
	const phone = await attempt("phone focus", focus(open, base_url, PHONE, browser));
	return [...results.flat(), ...desktop, ...phone];
};

export default check;
