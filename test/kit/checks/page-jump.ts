/**
 * Page jump and the handoff to search. Fixture needs are listed in FIXTURE below.
 */
import type { Page } from "playwright";
import type { Check, OpenPage } from "../check";

const FIXTURE = {
	/** Any docs page with a header. */
	start: "guides/long/",
	/** A word in that page's body, and in no title or description. */
	word: "quokka",
	/** A page to jump to, its title and its sidebar section. */
	target: { title: "No headings", path: "guides/no-headings/", group: "Guides" },
	/** Title of a page with `draft: true`. */
	draft: "Draft page",
};

const trigger = "button[data-docs-jump]";
const palette = "dialog.command-palette";
const field = `${palette} input`;
const row = `${palette} [role="option"]`;
const fullText = `${row}:has-text("Search full text")`;
const search = "site-search dialog[open]";
const input = "#starlight__search .pagefind-ui__search-input";
const result = "#starlight__search .pagefind-ui__result";

const address = (base_url: string, path: string) => new URL(path, base_url.replace(/\/?$/, "/")).href;

const visit = async (open: OpenPage, base_url: string) => {
	const page = await open();
	page.setDefaultTimeout(10_000);
	await page.goto(address(base_url, FIXTURE.start), { waitUntil: "networkidle" });
	return page;
};

const expect = (ok: boolean, message: string): readonly string[] => (ok ? [] : [message]);

const openPalette = async (page: Page) => {
	await page.click(trigger);
	await page.waitForSelector(field);
};

const searchState = (page: Page) =>
	page.evaluate(
		(selectors) => {
			const element = document.querySelector<HTMLInputElement>(selectors.input);
			return {
				open: document.querySelector(selectors.search) !== null,
				value: element?.value,
				focused: element !== null && document.activeElement === element,
				palettes: document.querySelectorAll(selectors.palette).length,
			};
		},
		{ search, input, palette },
	);

const handsOff = async (page: Page, how: "Enter" | "click", query: string) => {
	await openPalette(page);
	await page.fill(field, query);
	if (how === "Enter") await page.press(field, "Enter");
	else await page.click(fullText);
	await page.waitForSelector(input);
	// Only the plain word is sure to match; other text may rightly find nothing.
	if (query === FIXTURE.word) await page.waitForSelector(result);
	// Long enough for a late focus change to undo the handoff.
	await page.waitForTimeout(500);
	const state = await searchState(page);
	const label = `${how} with "${query}"`;
	return [
		...expect(state.open, `${label}: search is not open`),
		...expect(state.value === query, `${label}: search holds "${String(state.value)}"`),
		...expect(state.focused, `${label}: the search input is not focused`),
		...expect(state.palettes === 0, `${label}: the palette is still open`),
	];
};

const lazy = async (open: OpenPage, base_url: string) => {
	const page = await open();
	const early: Promise<boolean>[] = [];
	const lists: string[] = [];
	page.on("request", (request) => {
		if (request.url().endsWith("pages.json")) lists.push(request.url());
	});
	page.on("response", (response) => {
		if (response.url().endsWith(".js")) early.push(response.text().then((body) => body.includes("command-palette")));
	});
	await page.goto(address(base_url, FIXTURE.start), { waitUntil: "networkidle" });
	const loaded = await Promise.all(early);
	const before = lists.length;
	await openPalette(page);
	return [
		...expect(!loaded.includes(true), "palette code loaded before the first open"),
		...expect(before === 0, "pages.json was requested before the first open"),
		...expect((await page.locator(trigger).count()) === 1, "there is not exactly one trigger"),
		...expect(!(await page.isVisible("site-search button[data-open-modal]")), "Starlight's trigger is visible"),
	];
};

const shortcutWhileLoading = async (open: OpenPage, base_url: string) => {
	const page = await visit(open, base_url);
	await page.route("**/*.js", async (route) => {
		await new Promise((resolve) => setTimeout(resolve, 1500));
		await route.continue();
	});
	await page.keyboard.press("Control+k");
	await page.keyboard.press("Control+k");
	await page.waitForSelector(field);
	await page.waitForTimeout(2000);
	const count = await page.locator(palette).count();
	const starlight = await page.locator(search).count();
	await page.keyboard.press("Escape");
	const focused = await page.evaluate((selector) => document.activeElement?.matches(selector) === true, trigger);
	return [
		...expect(count === 1, `two shortcuts while loading opened ${String(count)} palettes`),
		...expect(starlight === 0, "the shortcut also opened search"),
		...expect(focused, "Escape after the shortcut did not focus the trigger"),
	];
};

const escapeAndGroups = async (open: OpenPage, base_url: string) => {
	const page = await visit(open, base_url);
	await openPalette(page);
	await page.waitForSelector(`${row}:has-text("${FIXTURE.target.title}")`);
	const text = (await page.textContent(palette)) ?? "";
	await page.keyboard.press("Escape");
	await page.waitForSelector(palette, { state: "detached" });
	const focused = await page.evaluate((selector) => document.activeElement?.matches(selector) === true, trigger);
	await openPalette(page);
	await page.fill(field, FIXTURE.target.title);
	await page.press(field, "Enter");
	const url = address(base_url, FIXTURE.target.path);
	await page.waitForURL(url);
	return [
		...expect(focused, "Escape did not return focus to the trigger"),
		...expect(text.includes(FIXTURE.target.group), "the sidebar section label is missing"),
		...expect(!text.includes(FIXTURE.draft), "a draft page is listed"),
	];
};

const handoff = async (open: OpenPage, base_url: string) => {
	const page = await visit(open, base_url);
	const entered = await handsOff(page, "Enter", FIXTURE.word);
	await page.keyboard.press("Control+k");
	await page.waitForTimeout(500);
	const during = await searchState(page);
	await page.keyboard.press("Escape");
	await page.waitForSelector(search, { state: "detached" });
	// Pagefind keeps the last text, so this also shows that an empty query clears it.
	const emptied = await handsOff(page, "click", "");
	await page.keyboard.press("Escape");
	await page.waitForSelector(search, { state: "detached" });
	const clicked = await handsOff(page, "click", `${FIXTURE.word} "<b>"`);
	return [
		...entered,
		...emptied,
		...clicked,
		...expect(during.open && during.palettes === 0, "the shortcut did something while search was open"),
	];
};

const latePagefind = async (open: OpenPage, base_url: string, how: "Enter" | "click") => {
	const page = await open();
	page.setDefaultTimeout(10_000);
	// Starlight builds Pagefind from an idle callback.
	await page.addInitScript(() => {
		window.requestIdleCallback = (callback) =>
			window.setTimeout(() => {
				callback({ didTimeout: false, timeRemaining: () => 0 });
			}, 4000);
	});
	await page.goto(address(base_url, FIXTURE.start), { waitUntil: "load" });
	await page.waitForSelector(`${trigger}:enabled`);
	const early = await page.locator(input).count();
	const failures = await handsOff(page, how, FIXTURE.word);
	return [
		...expect(early === 0, "late Pagefind was not simulated: its input already existed"),
		...failures.map((failure) => `late Pagefind, ${failure}`),
	];
};

// Pagefind that never builds its input must not stop search from opening.
const noPagefind = async (open: OpenPage, base_url: string) => {
	const page = await open();
	page.setDefaultTimeout(10_000);
	await page.addInitScript(() => {
		window.requestIdleCallback = () => 0;
	});
	await page.goto(address(base_url, FIXTURE.start), { waitUntil: "load" });
	await openPalette(page);
	await page.fill(field, FIXTURE.word);
	await page.press(field, "Enter");
	await page.waitForSelector(search);
	await page.waitForTimeout(500);
	const state = await searchState(page);
	const built = await page.locator(input).count();
	return [
		...expect(built === 0, "a missing Pagefind was not simulated: its input exists"),
		...expect(state.open && state.palettes === 0, "search did not open without Pagefind's input"),
	];
};

const shortcutWhileOpen = async (open: OpenPage, base_url: string) => {
	const page = await visit(open, base_url);
	await openPalette(page);
	await page.keyboard.press("Control+k");
	await page.waitForTimeout(500);
	const palettes = await page.locator(palette).count();
	const searches = await page.locator(search).count();
	return expect(
		palettes === 1 && searches === 0,
		`the shortcut on an open palette left ${String(palettes)} palettes and ${String(searches)} search dialogs`,
	);
};

/** Focus targets where "/" must not open search, added to the page by the check. */
const PROBES = {
	input: '<input id="probe">',
	textarea: '<textarea id="probe"></textarea>',
	select: '<select id="probe"><option>One</option></select>',
	contenteditable: '<div id="probe" contenteditable="true">x</div>',
	dialog: '<dialog><button id="probe">Inside</button></dialog>',
};

const searchStays = async (page: Page, label: string, key: string) => {
	await page.keyboard.press(key);
	await page.waitForTimeout(200);
	return expect((await page.locator(search).count()) === 0, `${key} ${label} opened search`);
};

const slashShortcut = async (open: OpenPage, base_url: string) => {
	const page = await visit(open, base_url);
	await page.waitForSelector(`${trigger}:enabled`);
	const ignored = await Object.entries(PROBES).reduce<Promise<readonly string[]>>(async (done, [name, markup]) => {
		const failures = await done;
		await page.evaluate((html) => {
			const host = document.body.appendChild(document.createElement("div"));
			host.id = "probe-host";
			host.innerHTML = html;
			host.querySelector("dialog")?.showModal();
			document.getElementById("probe")?.focus();
		}, markup);
		const found = await searchStays(page, `in ${name}`, "/");
		await page.evaluate(() => {
			document.getElementById("probe-host")?.remove();
		});
		return [...failures, ...found];
	}, Promise.resolve([]));
	const modified = await ["Control+/", "Meta+/", "Alt+/"].reduce<Promise<readonly string[]>>(
		async (done, key) => [...(await done), ...(await searchStays(page, "on the page", key))],
		Promise.resolve([]),
	);
	await page.keyboard.press("/");
	await page.waitForSelector(input);
	await page.waitForTimeout(500);
	const state = await searchState(page);
	return [
		...ignored,
		...modified,
		...expect(state.open && state.focused, '"/" did not open search with its input focused'),
		...expect(state.value === "", `"/" left "${String(state.value)}" in the search input`),
	];
};

const attempt = (name: string, run: Promise<readonly string[]>) =>
	run.then(
		(failures) => failures.map((failure) => `${name}: ${failure}`),
		(error: unknown) => [`${name}: ${String(error)}`],
	);

const check: Check = async (open, base_url) => {
	const results = await Promise.all([
		attempt("lazy", lazy(open, base_url)),
		attempt("shortcut", shortcutWhileLoading(open, base_url)),
		attempt("palette", escapeAndGroups(open, base_url)),
		attempt("handoff", handoff(open, base_url)),
		attempt("late Enter", latePagefind(open, base_url, "Enter")),
		attempt("late click", latePagefind(open, base_url, "click")),
		attempt("no Pagefind", noPagefind(open, base_url)),
		attempt("shortcut while open", shortcutWhileOpen(open, base_url)),
		attempt("slash", slashShortcut(open, base_url)),
	]);
	return results.flat();
};

export default check;
