/**
 * `bun run docs:shots [--out <dir>] [--only <slug,slug>] [--keep-going]`: screenshots of the BUILT docs (docs/dist,
 * so run `bun run docs:build` first), served under /ui/ like GitHub Pages.
 *
 * - every page, light + dark, 1280px, full page: `<slug>__<theme>.png`
 * - MOBILE_PAGES at 390px: `<slug>__<theme>__mobile.png`
 * - interaction states (INTERACTIONS): `<slug>__<state>__<theme>.png`
 *
 * - CHECKS: computed-style regression checks (docs cascade, the 390px Starlight header, component
 *   sizes), in both themes; each also saves a viewport shot `check-<name>__<theme>.png`
 *   checks that drive an async state (pending/error/loading) also save an element shot of the
 *   MID-STATE as `check-<name>__<state>__<theme>.png`, taken inside `measure` before it moves on.
 *
 * Every page load is checked for console errors and uncaught exceptions (hydration breakage shows
 * up there). Console errors and failed checks are listed at the end and the script exits 1.
 * Pages load with reduced motion, so count-ups and entrance animations show their final state.
 *
 * `--keep-going` runs every selected check even after one crashes (a Playwright timeout inside
 * prepare/measure) and reports all failures at the end, instead of stopping at the first crash.
 */
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { type Browser, type Locator, type Page, chromium } from "playwright";

type Theme = "light" | "dark";
type Interaction = {
	slug: string;
	state: string;
	viewport?: Viewport;
	/** Screenshot this element (locator) instead of the viewport, e.g. the open dialog or demo section. */
	shot?: string;
	run: (page: Page) => Promise<void>;
};
type Viewport = { width: number; height: number };
/** `measure` runs in the page and returns what it saw; `failures` turns that into messages (empty = pass). */
type Prepare = (page: Page) => Promise<void>;
/** Element screenshot handed to `measure`: `state` names the mid-state, `selector` the element to shoot. */
type Capture = (state: string, selector: string) => Promise<void>;
type Check = {
	name: string;
	route: string;
	viewport: Viewport;
	/** Open the page with hasTouch + isMobile (a coarse-pointer phone). */
	touch?: boolean;
	/** `false` loads the server markup alone, as a reader without JavaScript gets it. */
	javaScript?: false;
	/** Runs before any page script, e.g. to take a browser API away. */
	initScript?: () => void;
	/** Also run `measure` on a fine-pointer page at the same viewport; failures sees both results. */
	compareFine?: boolean;
	/** Optional interaction to set up before measuring (open a modal or menu). */
	prepare?: Prepare;
	measure: (page: Page, capture: Capture) => Promise<Record<string, unknown>>;
} & (
	| { compareFine?: false; failures: (seen: Record<string, unknown>) => string[] }
	| { compareFine: true; failures: (seen: Record<string, unknown>, fine: Record<string, unknown>) => string[] }
);

const ROOT = resolve(import.meta.dirname, "..");
const DIST = join(ROOT, "docs", "dist");
const BASE = "/ui";
const THEMES: Theme[] = ["light", "dark"];
const DESKTOP = { width: 1280, height: 900 };
const MOBILE = { width: 390, height: 844 };
// Every component page ends in a PropsTable, so these also cover the stacked props layout; the
// long-form getting-started pages get 390px coverage too (wide tables, code blocks, admonitions).
const MOBILE_PAGES = new Set([
	"data-table",
	"banner",
	"mini-chart",
	"card",
	"tree",
	"splitter",
	"date-picker",
	"toolbar",
	"number-input",
	"combobox",
	"file-drop",
	"json-tree",
	"log-viewer",
	"waterfall",
	"diff-view",
	"calendar-heatmap",
	"overlap-finder",
	"impact-preview",
	"setting-trace",
	"installation",
	"upgrading-to-1",
	"otp-input",
	"comment-thread",
]);

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
	const index = args.indexOf(name);
	return index === -1 ? undefined : args.at(index + 1);
};
const outDir = resolve(flag("--out") ?? join(ROOT, "docs", ".shots"));
const only = flag("--only")?.split(",");
/** Run every selected check even when one crashes, reporting all failures at the end. */
const keepGoing = args.includes("--keep-going");

const log = (line: string) => process.stdout.write(`${line}\n`);

const htmlPages = (dir: string): string[] =>
	readdirSync(dir).flatMap((entry) => {
		const path = join(dir, entry);
		if (statSync(path).isDirectory()) return htmlPages(path);
		return entry === "index.html" ? [path] : [];
	});

// "/ui/components/data-table/" → "data-table"; the landing page is "landing".
const routes = htmlPages(DIST)
	.map((file) => {
		const route = relative(DIST, file).replace(/index\.html$/, "");
		const slug = route === "" ? "landing" : (route.split("/").filter(Boolean).at(-1) ?? route);
		return { route: `${BASE}/${route}`, slug };
	})
	.toSorted((a, b) => a.slug.localeCompare(b.slug));

const duplicate = routes.find((r, i) => routes.findIndex((other) => other.slug === r.slug) !== i);

const serveFile = (pathname: string): Response => {
	const relativePath = decodeURIComponent(pathname.slice(BASE.length));
	const candidate = join(DIST, relativePath);
	if (!candidate.startsWith(DIST)) return new Response("forbidden", { status: 403 });
	const file = existsSync(candidate) && statSync(candidate).isDirectory() ? join(candidate, "index.html") : candidate;
	return existsSync(file) ? new Response(Bun.file(file)) : new Response("not found", { status: 404 });
};

const server = Bun.serve({
	port: 0,
	fetch: (request) => {
		const { pathname } = new URL(request.url);
		return pathname.startsWith(BASE) ? serveFile(pathname) : new Response("not found", { status: 404 });
	},
});
const origin = `http://localhost:${String(server.port)}`;

const errors: string[] = [];

const openPage = async (
	browser: Browser,
	theme: Theme,
	viewport: Viewport,
	route: string,
	touch = false,
	run_scripts = true,
	init_script?: () => void,
) => {
	const context = await browser.newContext({
		viewport,
		deviceScaleFactor: 1,
		colorScheme: theme,
		reducedMotion: "reduce",
		hasTouch: touch,
		isMobile: touch,
		javaScriptEnabled: run_scripts,
	});
	await context.addInitScript((t) => {
		localStorage.setItem("starlight-theme", t);
	}, theme);
	if (init_script) await context.addInitScript(init_script);
	// Docs telemetry must never reach production pulse from a shot run; routing it to an
	// empty 204 also removes the offline "[pulse] flush error" console errors. Never
	// filter console errors by text instead — a real error must still fail the run.
	await context.route("https://pulse.devpad.tools/**", (request_route) => request_route.fulfill({ status: 204 }));
	const page = await context.newPage();
	const where = `${route} [${theme} ${String(viewport.width)}]`;
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(`${where} console: ${message.text()}`);
	});
	page.on("pageerror", (error) => {
		errors.push(`${where} pageerror: ${error.message}`);
	});
	await page.goto(origin + route, { waitUntil: "networkidle" });
	await page.evaluate(() => document.fonts.ready);
	// Let the client:load islands hydrate (astro drops `ssr` once hydrated); client:visible ones hydrate on scroll.
	if (run_scripts) {
		await page.waitForFunction(
			() => document.querySelectorAll('astro-island[ssr][client="load"]').length === 0,
			undefined,
			{
				timeout: 10_000,
			},
		);
	}
	return page;
};

const hoverPlot = async (page: Page, label: string) => {
	const plot = page.getByRole("group", { name: label, exact: true });
	await plot.scrollIntoViewIfNeeded();
	const box = await plot.boundingBox();
	if (!box) {
		errors.push(`no plot "${label}" to hover`);
		return;
	}
	await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.5);
	await page.locator(".mini-chart-readout").first().waitFor({ state: "visible" });
};

const openClipPopover: Prepare = async (page) => {
	const section = page.locator("#popover-clip-demo");
	await section.scrollIntoViewIfNeeded();
	await section.getByRole("button", { name: "status" }).click();
	await section.locator(".popover-panel").waitFor({ state: "visible" });
};

const openTransformPopover: Prepare = async (page) => {
	const section = page.locator("#popover-transform-demo");
	await section.scrollIntoViewIfNeeded();
	await section.getByRole("button", { name: "filters" }).click();
	await section.locator(".popover-panel").waitFor({ state: "visible" });
};

type Beside = { open: boolean; gap: number; edge: number; top: number; inView: boolean; held: boolean };

/** Where an open menu sits relative to its trigger, and whether the element tagged as focused still is. */
const readBeside = (input: { trigger: string; menu: string }): Beside => {
	const trigger = document.querySelector(input.trigger);
	const menu = document.querySelector<HTMLElement>(input.menu);
	if (!trigger || !menu) {
		return { open: false, gap: Number.NaN, edge: Number.NaN, top: Number.NaN, inView: false, held: false };
	}
	const button = trigger.getBoundingClientRect();
	const panel = menu.getBoundingClientRect();
	const active = document.activeElement;
	return {
		open: menu.matches(":popover-open"),
		gap: menu.dataset.side === "top" ? button.top - panel.bottom : panel.top - button.bottom,
		edge: menu.classList.contains("dropdown-menu-start") ? panel.left - button.left : panel.right - button.right,
		top: button.top,
		inView: button.top >= 0 && button.bottom <= window.innerHeight,
		held: active instanceof HTMLElement && active.dataset.probe === "held" && menu.contains(active),
	};
};

const tagFocused = () => {
	if (document.activeElement instanceof HTMLElement) document.activeElement.dataset.probe = "held";
};

const besideFailures = (before: Beside, after: Beside): string[] => [
	...expectEqual("[check] the trigger moved", Math.abs(after.top - before.top) > 50, true),
	...expectEqual("[check] the trigger is still in view", after.inView, true),
	...expectEqual("[component] the menu is still open", after.open, true),
	...expectEqual("[component] the menu is --space-xs off its trigger", Math.abs(after.gap - 4) <= 1, true),
	...expectEqual("[component] the menu is aligned with its trigger", Math.abs(after.edge) <= 1, true),
	...expectEqual("[component] focus is where it was", after.held, true),
];

// #31: scroll the flip trigger to ~40px above the viewport bottom, so there is no room below it.
const openFlipMenu: Prepare = async (page) => {
	const trigger = page.locator('#dropdown-flip-demo button[aria-label="row actions"]');
	await trigger.scrollIntoViewIfNeeded();
	await page.evaluate(() => {
		const button = document.querySelector<HTMLElement>('#dropdown-flip-demo button[aria-label="row actions"]');
		if (!button) return;
		const box = button.getBoundingClientRect();
		window.scrollBy(0, box.bottom - (window.innerHeight - 40));
	});
	await trigger.click();
	await page.locator("#dropdown-flip-demo .dropdown-menu").waitFor({ state: "visible" });
};

const openDropdownInModal: Prepare = async (page) => {
	await page.locator("#dropdown-modal-demo").getByRole("button", { name: "open menu modal" }).click();
	const dialog = page.locator("dialog[open]");
	await dialog.waitFor({ state: "visible" });
	await dialog.getByRole("button", { name: "modal actions" }).click();
	await dialog.locator(".dropdown-menu").waitFor({ state: "visible" });
};

const openRankedPalette: Prepare = async (page) => {
	await page.locator("#command-palette-ranked-demo").getByRole("button", { name: "open ranked palette" }).click();
	await page.getByRole("listbox").waitFor({ state: "visible" });
};

const openMultiSelectClipMenu: Prepare = async (page) => {
	const section = page.locator("#multi-select-clip-demo");
	await section.scrollIntoViewIfNeeded();
	await section.getByRole("button", { name: "Add" }).click();
	await section.locator(".multi-select-menu").waitFor({ state: "visible" });
};

const openMultiSelectInModal: Prepare = async (page) => {
	await page.locator("#multi-select-in-modal-demo").getByRole("button", { name: "open modal" }).click();
	const dialog = page.locator("dialog[open]");
	await dialog.waitFor({ state: "visible" });
	await dialog.getByRole("button", { name: "Add" }).click();
	await dialog.locator(".multi-select-menu").waitFor({ state: "visible" });
};

const openComboboxInModal: Prepare = async (page) => {
	await page.locator("#combobox-in-modal-demo").getByRole("button", { name: "open repo modal" }).click();
	const dialog = page.locator("dialog[open]");
	await dialog.waitFor({ state: "visible" });
	await dialog.locator('[role="combobox"]').focus();
	await page.keyboard.press("ArrowDown");
	await dialog.locator(".combobox-menu").waitFor({ state: "visible" });
};

const openComboboxClipMenu: Prepare = async (page) => {
	const section = page.locator("#combobox-clip-demo");
	await section.scrollIntoViewIfNeeded();
	await section.locator('[role="combobox"]').click();
	await page.keyboard.press("ArrowDown");
	await section.locator(".combobox-menu").waitFor({ state: "visible" });
};

const openAlertDialog: Prepare = async (page) => {
	await page.locator("#alert-dialog-demo").getByRole("button", { name: "delete project" }).click();
	await page.locator("dialog[open][role='alertdialog']").waitFor({ state: "visible" });
};

const openSideSheet =
	(placement: "start" | "end"): Prepare =>
	async (page) => {
		await page
			.locator("#modal-side-demo")
			.getByRole("button", { name: `open ${placement} sheet` })
			.click();
		await page.locator("dialog[open].modal-side").waitFor({ state: "visible" });
	};

// --- phase 2 (U13–U18) -------------------------------------------------------

/** #31 recipe: scroll an element so its bottom sits `margin` px above the viewport bottom. */
const scrollBottomTo = (page: Page, selector: string, margin: number) =>
	page.evaluate(
		({ sel, edge_margin }) => {
			const el = document.querySelector<HTMLElement>(sel);
			if (!el) return;
			const box = el.getBoundingClientRect();
			window.scrollBy(0, box.bottom - (window.innerHeight - edge_margin));
		},
		{ sel: selector, edge_margin: margin },
	);

/** The paging demo's picker, opened with its trigger 40px above the viewport bottom (side: top). */
const openDatePickerAtBottom: Prepare = async (page) => {
	const trigger = page.locator("#date-picker-paging-demo .date-picker-trigger");
	await trigger.scrollIntoViewIfNeeded();
	await scrollBottomTo(page, "#date-picker-paging-demo .date-picker-trigger", 40);
	await trigger.click();
	await page.locator("#date-picker-paging-demo .date-picker-panel").waitFor({ state: "visible" });
};

/** Pages the open panel's calendar forward `times` months via the real "Next month" button. */
const pageMonths = async (page: Page, panel_sel: string, times: number) => {
	for (let step = 0; step < times; step += 1) {
		await page.locator(`${panel_sel} button[aria-label="Next month"]`).click();
	}
};

/** Week rows that hold day cells (the weekday header is also a .calendar-week), plus the title. */
const calendarState = (page: Page, scope: string) =>
	page.evaluate((sel) => {
		const weeks = [...document.querySelectorAll<HTMLElement>(`${sel} .calendar-week`)].filter(
			(week) => week.querySelector(".calendar-day") !== null,
		).length;
		const title = document.querySelector<HTMLElement>(`${sel} .calendar-title`)?.textContent ?? null;
		const panel = document.querySelector<HTMLElement>(sel);
		return { weeks, title, side: panel?.dataset.side ?? null };
	}, scope);

/** Escape-in-Modal for the DatePicker panel: open the modal, then the panel inside it. */
const openDatePickerModal: Prepare = async (page) => {
	await page.locator("#date-picker-in-modal-demo").getByRole("button", { name: "open modal" }).click();
	const dialog = page.locator("dialog[open]");
	await dialog.waitFor({ state: "visible" });
	await dialog.locator(".date-picker-trigger").click();
	await dialog.locator(".date-picker-panel").waitFor({ state: "visible" });
};

/** Escape-in-Modal for the ContextMenu menu: open the modal, then right-click the region in it. */
const openContextMenuModal: Prepare = async (page) => {
	await page.locator("#context-menu-modal-demo").getByRole("button", { name: "open region modal" }).click();
	const dialog = page.locator("dialog[open]");
	await dialog.waitFor({ state: "visible" });
	await dialog.locator(".context-menu > div").click({ button: "right" });
	await dialog.locator(".dropdown-menu").waitFor({ state: "visible" });
};

/** A synthetic Files drag: dispatch `type` with a real DataTransfer holding a .csv File. */
const dispatchFileDrag = (page: Page, selector: string, event_type: string) =>
	page.evaluate(
		({ sel, drag_type }) => {
			const el = document.querySelector(sel);
			if (!el) return false;
			const transfer = new DataTransfer();
			transfer.items.add(new File(["a,b"], "demo.csv", { type: "text/csv" }));
			el.dispatchEvent(new DragEvent(drag_type, { dataTransfer: transfer, bubbles: true, cancelable: true }));
			return true;
		},
		{ sel: selector, drag_type: event_type },
	);

type GutterScan = {
	centre: boolean;
	before: boolean;
	after: boolean;
	rect: Array<number>;
} | null;

/** Centre ±18px hit tests and the rect of one orientation's gutter (runs in the page). */
const scanGutter = (input: { scope: string; axis: "x" | "y" }): GutterScan => {
	const gutter = document.querySelector<HTMLElement>(`${input.scope} .splitter-gutter`);
	if (!gutter) return null;
	gutter.scrollIntoView({ block: "center" });
	const box = gutter.getBoundingClientRect();
	const cx = box.x + box.width / 2;
	const cy = box.y + box.height / 2;
	const hit = (x: number, y: number) => {
		const top = document.elementFromPoint(x, y);
		return top !== null && (top === gutter || gutter.contains(top));
	};
	return input.axis === "x"
		? { centre: hit(cx, cy), before: hit(cx - 18, cy), after: hit(cx + 18, cy), rect: [box.width, box.height] }
		: { centre: hit(cx, cy), before: hit(cx, cy - 18), after: hit(cx, cy + 18), rect: [box.width, box.height] };
};

/**
 * Content-column alignment + leaf/branch mix of every sibling group (≥2 rows) in the page's trees:
 * the top level of each root plus each nested [role="group"]. Self-contained — page.evaluate
 * serialises only this function, so module-level helpers are not reachable from it.
 */
const treeSiblingScan = () => {
	const groups: Array<{ rows: number; spread: number | null; mixed: boolean }> = [];
	// Closure over `groups` keeps this helper inside the serialised function.
	const record = (rows: HTMLElement[]) => {
		if (rows.length < 2) return;
		const lefts = rows.map((row) => {
			const content = row.querySelector<HTMLElement>(".tree-content");
			return content ? Math.round(content.getBoundingClientRect().left) : null;
		});
		const known = lefts.filter((left) => left !== null);
		groups.push({
			rows: rows.length,
			spread: known.length === rows.length ? Math.max(...known) - Math.min(...known) : null,
			mixed:
				rows.some((row) => row.querySelector(".tree-toggle") !== null) &&
				rows.some((row) => row.querySelector(".tree-toggle") === null),
		});
	};
	for (const root of document.querySelectorAll<HTMLElement>(".demo-preview .tree")) {
		record([...root.querySelectorAll<HTMLElement>(":scope > .tree-node")]);
		for (const group of root.querySelectorAll<HTMLElement>('.tree-node > [role="group"]')) {
			record([...group.querySelectorAll<HTMLElement>(":scope > .tree-node")]);
		}
	}
	return { groups };
};

/**
 * State of one toastPromise `<li>` (runs in the page on a captured element handle): the class
 * attribute (not the deprecated `className` property), role, title and spinner presence.
 */
type ToastRead = {
	class_attr: string | null;
	role: string | null;
	title: string | null;
	spinner: boolean;
	/** The tone indicator: an svg.toast-icon once settled (the loading state spins instead). */
	icon: boolean;
};
const readToastHandle = (el: SVGElement | HTMLElement): ToastRead => ({
	class_attr: el.getAttribute("class"),
	role: el.getAttribute("role"),
	title: el.querySelector(".toast-title")?.textContent ?? null,
	spinner: el.querySelector(".spinner") !== null,
	icon: el.querySelector("svg.toast-icon") !== null,
});

/** Rect + computed style of the open side sheet, placement-independent. */
const sideSheetMeasure = async (page: Page): Promise<Record<string, unknown>> => {
	await settle(page);
	return page.evaluate(() => {
		const dialog = document.querySelector<HTMLElement>("dialog[open].modal.modal-side");
		if (!dialog) return { found: false };
		const box = dialog.getBoundingClientRect();
		return {
			found: true,
			placement: dialog.closest(".overlay")?.getAttribute("data-placement") ?? null,
			left: box.left,
			right: box.right,
			top: box.top,
			height: box.height,
			width: box.width,
			innerWidth: window.innerWidth,
			innerHeight: window.innerHeight,
			radius: getComputedStyle(dialog).borderRadius,
		};
	});
};

/** Flush (≤3px) with the placement's edge, capped at min(28rem, 100vw), full height, square. */
const sideSheetFailures = (seen: Record<string, unknown>, placement: "start" | "end"): string[] => {
	if (seen.found !== true) return ["no open .modal.modal-side dialog"];
	const edge = placement === "start" ? Number(seen.left) : Number(seen.innerWidth) - Number(seen.right);
	return [
		...expectEqual("placement", seen.placement, placement),
		...(edge >= -1 && edge <= 3
			? []
			: [`the sheet's ${placement} edge is ${String(edge)}px from the viewport edge, expected ≤3px`]),
		...(Number(seen.width) <= 449 ? [] : [`the sheet is ${String(seen.width)}px wide, expected ≤ min(28rem, 100vw)`]),
		...offByOne("sheet top", seen.top, 0),
		...offByOne("sheet height", seen.height, Number(seen.innerHeight)),
		...expectEqual("side sheets are square-cornered", seen.radius, "0px"),
	];
};

const INTERACTIONS: Interaction[] = [
	{
		slug: "tooltip",
		state: "hover",
		run: async (page) => {
			const trigger = page.getByRole("button", { name: "top", exact: true });
			await trigger.scrollIntoViewIfNeeded();
			await trigger.hover();
			await page.getByRole("tooltip", { name: "Copies the run id" }).waitFor({ state: "visible" });
		},
	},
	{
		slug: "popover",
		state: "open",
		run: async (page) => {
			await page.getByRole("button", { name: "details", exact: true }).click();
			await page.getByRole("dialog", { name: "run details" }).waitFor({ state: "visible" });
		},
	},
	{
		slug: "modal",
		state: "open",
		run: async (page) => {
			await page.getByRole("button", { name: "open basic modal" }).click();
			await page.getByRole("dialog").filter({ hasText: "basic modal" }).waitFor({ state: "visible" });
		},
	},
	{
		slug: "toast",
		state: "open",
		run: async (page) => {
			await page.getByRole("button", { name: "with action" }).click();
			await page.getByRole("button", { name: "success", exact: true }).click();
			await page.locator(".toast").nth(1).waitFor({ state: "visible" });
		},
	},
	{ slug: "mini-chart", state: "hover", run: (page) => hoverPlot(page, "requests and errors") },
	{ slug: "mini-chart", state: "compact-hover", run: (page) => hoverPlot(page, "requests, compact") },
	{
		// #30 recipe C: the hovered row is --bg-alt with no accent bar and no outline.
		slug: "dropdown",
		state: "hover",
		run: async (page) => {
			const section = page.locator("#dropdown-shortcuts-demo");
			await section.scrollIntoViewIfNeeded();
			await section.getByRole("button", { name: "commands" }).click();
			await section.locator(".dropdown-menu").waitFor({ state: "visible" });
			await section.locator(".dropdown-item").first().hover();
		},
	},
	{
		// #30 recipe C: the keyboard-highlighted row adds the inset focus outline.
		slug: "dropdown",
		state: "keyboard",
		run: async (page) => {
			const section = page.locator("#dropdown-shortcuts-demo");
			await section.scrollIntoViewIfNeeded();
			await section.getByRole("button", { name: "commands" }).focus();
			await page.keyboard.press("ArrowDown");
			await section.locator(".dropdown-menu").waitFor({ state: "visible" });
		},
	},
	{
		// #30 recipe C: the palette's selected row shows the same outline over --bg-alt.
		slug: "command-palette",
		state: "selected",
		run: async (page) => {
			await page.locator("#command-palette-demo").getByRole("button", { name: "open command palette" }).click();
			await page.getByRole("listbox").waitFor({ state: "visible" });
		},
	},
	{
		// #31: the popover that escapes the clipping scroll pane, open in the top layer.
		slug: "popover",
		state: "clip-open",
		run: openClipPopover,
	},
	{
		// #31: the flip demo with the trigger near the viewport bottom and the menu open above it.
		slug: "dropdown",
		state: "flip-open",
		run: openFlipMenu,
	},
	{
		// #35: full placement at phone width.
		slug: "modal",
		state: "full-open",
		viewport: MOBILE,
		run: async (page) => {
			await page.getByRole("button", { name: "open full sheet" }).click();
			await page.getByRole("dialog").filter({ hasText: "all sources" }).waitFor({ state: "visible" });
		},
	},
	{
		// #34: the ranked palette (mockup rank), freshly opened.
		slug: "command-palette",
		state: "ranked",
		run: openRankedPalette,
	},
	{
		// #34: ranked order with a typed query — the SegmentedControl sits outside the
		// palette, so it must be switched before opening.
		slug: "command-palette",
		state: "ranked-query",
		shot: "dialog.command-palette",
		run: async (page) => {
			const section = page.locator("#command-palette-ranked-demo");
			await section.scrollIntoViewIfNeeded();
			await section.getByRole("radio", { name: "ranked" }).click();
			await section.getByRole("button", { name: "open ranked palette" }).click();
			await page.getByRole("listbox").waitFor({ state: "visible" });
			await page.keyboard.type("bo");
			await settle(page);
		},
	},
	{
		// #29: the form modal freshly opened — autofocus ring on the input, × unfocused.
		slug: "modal",
		state: "form-open-focus",
		shot: "dialog[open]",
		run: async (page) => {
			await page.locator("#modal-form-demo").getByRole("button", { name: "open form modal" }).click();
			await page.getByRole("dialog").filter({ hasText: "subscribe" }).waitFor({ state: "visible" });
			await settle(page);
		},
	},
	{
		// #35: the full sheet at the default desktop viewport (full-open is the phone shot).
		slug: "modal",
		state: "full-open-desktop",
		shot: "dialog[open]",
		run: async (page) => {
			await page.getByRole("button", { name: "open full sheet" }).click();
			await page.getByRole("dialog").filter({ hasText: "all sources" }).waitFor({ state: "visible" });
			await settle(page);
		},
	},
	{
		// The end side sheet, freshly opened.
		slug: "modal",
		state: "end-open",
		shot: "dialog[open]",
		run: openSideSheet("end"),
	},
	{
		// The destructive confirm dialog, freshly opened (focus on Cancel).
		slug: "alert-dialog",
		state: "open",
		shot: "dialog[open][role='alertdialog']",
		run: openAlertDialog,
	},
	{
		// Pressed (toggle) buttons: the latched 14% wash, no hover.
		slug: "button",
		state: "pressed",
		shot: "#button-pressed-demo",
		run: async (page) => {
			await page.locator("#button-pressed-demo").scrollIntoViewIfNeeded();
			await settle(page);
		},
	},
	{
		// Pressed + hover: the 18% wash on a pressed ghost button.
		slug: "button",
		state: "pressed-hover",
		shot: "#button-pressed-demo",
		run: async (page) => {
			const section = page.locator("#button-pressed-demo");
			await section.scrollIntoViewIfNeeded();
			await section.getByRole("button", { name: "unread only pressed" }).hover();
			await settle(page);
		},
	},
	{
		// Phase 2: the DatePicker's anchored calendar panel, freshly opened.
		slug: "date-picker",
		state: "open",
		run: async (page) => {
			await page.locator("#date-picker-demo .date-picker-trigger").click();
			await page.locator("#date-picker-demo .date-picker-panel").waitFor({ state: "visible" });
		},
	},
	{
		// Phase 2: the ContextMenu opened at the pointer.
		slug: "context-menu",
		state: "open",
		run: async (page) => {
			const card = page.locator("#context-menu-pointer-demo .context-menu > div");
			await page.evaluate(() =>
				document.querySelector<HTMLElement>("#context-menu-pointer-demo")?.scrollIntoView({ block: "center" }),
			);
			const box = await card.boundingBox();
			if (!box) {
				errors.push("no #context-menu-pointer-demo card to right-click");
				return;
			}
			await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
			await page.locator("#context-menu-pointer-demo .dropdown-menu").waitFor({ state: "visible" });
		},
	},
];

const expectEqual = (label: string, actual: unknown, expected: unknown): string[] =>
	JSON.stringify(actual) === JSON.stringify(expected)
		? []
		: [`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`];

/** Failures when a px value drifts more than 1 from its expectation (the viewport-edge checks). */
const offByOne = (label: string, actual: unknown, expected: number): string[] => {
	const value = Number(actual);
	return Math.abs(value - expected) <= 1 ? [] : [`${label} is ${String(value)}, expected ${String(expected)} (±1)`];
};

/**
 * Per `.stat-strip` in the demo: cells per visual row (e.g. [[4], [3, 3]]) and the px of strip
 * width each row leaves uncovered (0 everywhere = no empty cells, the last row stretches).
 */
const measureStatStrips = (page: Page) =>
	page.evaluate(() => {
		const strips = [...document.querySelectorAll(".demo-preview .stat-strip")];
		return {
			rows: strips.map((strip) => {
				const tops = [...strip.querySelectorAll(".stat")].map((cell) => Math.round(cell.getBoundingClientRect().top));
				return [...new Set(tops)].map((top) => tops.filter((t) => t === top).length);
			}),
			uncovered: strips.map((strip) => {
				const inner = strip.getBoundingClientRect().width - 2;
				const cells = [...strip.querySelectorAll(".stat")].map((cell) => cell.getBoundingClientRect());
				const tops = [...new Set(cells.map((box) => Math.round(box.top)))];
				// Each cell overhangs its right hairline by 1px into the next (or into the clipped edge).
				return tops.map((top) =>
					Math.max(
						0,
						Math.round(
							inner - cells.filter((box) => Math.round(box.top) === top).reduce((sum, box) => sum + box.width - 1, 0),
						),
					),
				);
			}),
			hairline: (() => {
				const cell = document.querySelector(".demo-preview .stat-strip .stat");
				return cell ? getComputedStyle(cell).borderRightWidth : null;
			})(),
		};
	});

/** Every row of every strip covers the strip's width (0px uncovered). */
const noEmptyCells = (seen: Record<string, unknown>) => {
	const uncovered = Array.isArray(seen.uncovered) ? seen.uncovered : [];
	return expectEqual(
		"px of strip width left uncovered per row",
		uncovered,
		uncovered.map((rows: unknown) => (Array.isArray(rows) ? rows.map(() => 0) : [])),
	);
};

// --- #33 touch harness (task 1.4) ------------------------------------------

/** The interactive controls docs-shots samples (hidden inputs are 0×0 and skipped by the samplers). */
const TAP_CONTROLS = ":is(button, a[href], [role=tab], [role=radio], .checkbox, .toggle)";
/** The hosts that get an invisible ::after hit area under pointer: coarse (mirrors _base.css). */
const TAP_HOSTS = ".btn, .segmented-item, .checkbox, .radio, .toggle, .clamp-toggle, .badge-remove";
const TAP_TARGET = 44;

type Rect = { x: number; y: number; w: number; h: number };
type Probe = { side: string; x: number; y: number };

const openBasicModal: Prepare = async (page) => {
	await page.getByRole("button", { name: "open basic modal" }).click();
	await page.getByRole("dialog").filter({ hasText: "basic modal" }).waitFor({ state: "visible" });
};

const openShortcutsMenu: Prepare = async (page) => {
	const section = page.locator("#dropdown-shortcuts-demo");
	await section.scrollIntoViewIfNeeded();
	await section.getByRole("button", { name: "commands" }).click();
	await section.locator(".dropdown-menu").waitFor({ state: "visible" });
};

/** The fine-pointer counterpart of a compareFine check: same viewport and prepare, plain context. */
const measureFine = async (browser: Browser, check: Check, theme: Theme): Promise<Record<string, unknown>> => {
	const page = await openPage(browser, theme, check.viewport, check.route, false);
	if (check.prepare) await check.prepare(page);
	const seen = await check.measure(page, async () => {});
	await page.context().close();
	return seen;
};

/**
 * Let style changes land before sampling computed style: colours and insets can be mid-transition
 * for a few frames (reducedMotion shortens them, it does not remove them), so a same-tick read
 * still sees the previous value. Waits two frames, then past the longest --transition.
 */
const settle = async (page: Page) => {
	await page.evaluate(
		() =>
			new Promise<void>((done) => {
				requestAnimationFrame(() => {
					requestAnimationFrame(() => {
						done();
					});
				});
			}),
	);
	await page.waitForTimeout(250);
};

/** A coarse-pointer context must actually emulate pointer: coarse, or every touch check is void. */
const isCoarse = (page: Page) => page.evaluate(() => matchMedia("(pointer: coarse)").matches);

/** Computed colour of one CSS value via a throwaway probe (page scope, no Node closures). */
const probeColor = (page: Page, value: string) =>
	page.evaluate((probe_value) => {
		const probe = document.createElement("span");
		probe.style.color = probe_value;
		document.body.append(probe);
		const colour = getComputedStyle(probe).color;
		probe.remove();
		return colour;
	}, value);

/** Viewport-space rect of the first match, or null. */
const rectsOf = (page: Page, selector: string) =>
	page.evaluate((sel) => {
		const el = document.querySelector(sel);
		if (!(el instanceof HTMLElement)) return null;
		const box = el.getBoundingClientRect();
		return { x: box.x, y: box.y, w: box.width, h: box.height };
	}, selector);

/**
 * Does the point resolve to the element (the element itself or something inside it)?
 * One in-page implementation shared by every hit test, passed the point as an argument.
 */
const hits = (page: Page, selector: string, x: number, y: number) =>
	page.evaluate(
		({ sel, point }) => {
			const el = document.querySelector(sel);
			if (!(el instanceof HTMLElement)) return false;
			const top = document.elementFromPoint(point.x, point.y);
			return top !== null && (top === el || el.contains(top));
		},
		{ sel: selector, point: { x, y } },
	);

/**
 * Probe points just inside (inset > 0) or outside (inset < 0) the extended 44px hit box on the
 * given axes. ext = max(0, (44 − size) / 2) per axis, matching _base.css's --tap-ext.
 */
const edgeProbes = (
	label: string,
	rect: Rect,
	inset: number,
	axes: Array<"left" | "right" | "top" | "bottom"> = ["left", "right", "top", "bottom"],
): Probe[] => {
	const extX = Math.max(0, (TAP_TARGET - rect.w) / 2);
	const extY = Math.max(0, (TAP_TARGET - rect.h) / 2);
	const centreX = rect.x + rect.w / 2;
	const centreY = rect.y + rect.h / 2;
	return axes.map((axis) => ({
		side: `${label}.${axis}`,
		x: axis === "left" ? rect.x - extX + inset : axis === "right" ? rect.x + rect.w + extX - inset : centreX,
		y: axis === "top" ? rect.y - extY + inset : axis === "bottom" ? rect.y + rect.h + extY - inset : centreY,
	}));
};

/** Whether the point 2px above the toolbar's standalone "settings" button resolves to it. */
const hitsAboveSettings = (page: Page) =>
	page.evaluate((sel) => {
		const el = document.querySelector(sel);
		if (!(el instanceof HTMLElement)) return null;
		const box = el.getBoundingClientRect();
		const top = document.elementFromPoint(box.x + box.width / 2, box.y - 2);
		return top !== null && (top === el || el.contains(top));
	}, '#button-toolbar-demo button[aria-label="settings"]');

/** Flat boolean expectations: every key seen in the page must equal its expected value. */
const hitExpectations = (seen: Record<string, unknown>, expected: Record<string, boolean>): string[] =>
	Object.entries(expected).flatMap(([key, want]) =>
		seen[key] === want ? [] : [`${key}: expected ${String(want)}, got ${JSON.stringify(seen[key])}`],
	);

// --- DataTable sort/selection/virtual checks (tier 3, task 1.5) --------------

type SortHeaderRead = {
	sort: string | null;
	labelColour: string | null;
	upColour: string | null;
	downColour: string | null;
	upActive: boolean;
	downActive: boolean;
	icons: number;
};

/** State of every sortable header in #data-table-sort-demo (runs in the page). */
const readSortTable = (): { headers: SortHeaderRead[] } => {
	const table = document.querySelector("#data-table-sort-demo .data-table-table");
	if (!table) return { headers: [] };
	const headers = [...table.querySelectorAll("th.data-table-sortable")].map((th) => {
		const label = th.querySelector(".data-table-sort-label");
		const icons = [...th.querySelectorAll(".data-table-sort-icons .icon")];
		const up = icons.at(0) ?? null;
		const down = icons.at(1) ?? null;
		return {
			sort: th.getAttribute("aria-sort"),
			labelColour: label instanceof HTMLElement ? getComputedStyle(label).color : null,
			upColour: up ? getComputedStyle(up).color : null,
			downColour: down ? getComputedStyle(down).color : null,
			upActive: up !== null && up.hasAttribute("data-active"),
			downActive: down !== null && down.hasAttribute("data-active"),
			icons: icons.length,
		};
	});
	return { headers };
};

/** Computed focus ring on the header button that currently holds focus (runs in the page). */
const readSortFocus = (): { outline: string | null; offset: string | null; colour: string | null } | null => {
	const el = document.activeElement;
	if (!(el instanceof HTMLElement) || !el.classList.contains("data-table-sort")) return null;
	const style = getComputedStyle(el);
	return { outline: style.outlineStyle, offset: style.outlineOffset, colour: style.outlineColor };
};

type CornerHits = { topLeft: boolean; topRight: boolean; bottomLeft: boolean; bottomRight: boolean };

/** Do the th's four corners (3px inset) resolve into its sort button? (runs in the page) */
const readSortHits = (input: { th: string }): CornerHits => {
	const th = document.querySelector(input.th);
	const button = th?.querySelector(".data-table-sort");
	if (!(th instanceof HTMLElement) || !(button instanceof HTMLElement)) {
		return { topLeft: false, topRight: false, bottomLeft: false, bottomRight: false };
	}
	const box = th.getBoundingClientRect();
	const hit = (x: number, y: number) => {
		const top = document.elementFromPoint(x, y);
		return top !== null && (top === button || button.contains(top));
	};
	return {
		topLeft: hit(box.left + 3, box.top + 3),
		topRight: hit(box.right - 3, box.top + 3),
		bottomLeft: hit(box.left + 3, box.bottom - 3),
		bottomRight: hit(box.right - 3, box.bottom - 3),
	};
};

/** px between the sort button's right padding edge and the icon pair (runs in the page). */
const readSortPair = (input: { th: string }): number | null => {
	const button = document.querySelector(`${input.th} .data-table-sort`);
	const icons = document.querySelector(`${input.th} .data-table-sort-icons`);
	if (!(button instanceof HTMLElement) || !(icons instanceof HTMLElement)) return null;
	return Math.round(button.getBoundingClientRect().right - icons.getBoundingClientRect().right);
};

type SelectRead = {
	headOpacity: string | null;
	opacities: string[];
	width: number | null;
	status: string | null;
	selecting: boolean;
	activeRowInput: boolean;
	focusOutline: string | null;
	checkedMatches: boolean;
};

/** Selection reveal state of #data-table-select-demo (runs in the page). */
const readSelectTable = (): SelectRead => {
	const root = document.querySelector("#data-table-select-demo .data-table");
	if (!(root instanceof HTMLElement)) {
		return {
			headOpacity: null,
			opacities: [],
			width: null,
			status: null,
			selecting: false,
			activeRowInput: false,
			focusOutline: null,
			checkedMatches: false,
		};
	}
	const boxes = [...root.querySelectorAll<HTMLElement>("tbody .data-table-select .checkbox-box")];
	// The native input state must follow the selection (a preventDefault'd click is reverted by the
	// browser after the handler, leaving a selected row with an empty box).
	const checkedMatches = [...root.querySelectorAll("tbody tr")].every((row) => {
		const box = row.querySelector<HTMLInputElement>(".checkbox-input");
		return box !== null && box.checked === row.classList.contains("data-table-row-selected");
	});
	const head = root.querySelector(".data-table-table thead .data-table-select .checkbox-box");
	const cell = root.querySelector(".data-table-table tbody .data-table-select");
	const active = document.activeElement;
	const input = active instanceof HTMLInputElement && active.type === "checkbox" ? active : null;
	const sibling = input !== null ? input.nextElementSibling : null;
	const firstRow = root.querySelector(".data-table-table tbody tr");
	return {
		headOpacity: head instanceof HTMLElement ? getComputedStyle(head).opacity : null,
		opacities: boxes.map((box) => getComputedStyle(box).opacity),
		width: cell instanceof HTMLElement ? Math.round(cell.getBoundingClientRect().width) : null,
		status: root.querySelector(".data-table-selection")?.textContent ?? null,
		selecting: root.hasAttribute("data-selecting"),
		activeRowInput: input !== null && firstRow !== null && firstRow.contains(input),
		focusOutline: sibling instanceof HTMLElement ? getComputedStyle(sibling).outlineStyle : null,
		checkedMatches,
	};
};

type CellHits = { own: boolean[]; foreign: boolean[] };

/**
 * Corner probes (3px inset) of every tbody select cell: each must land in that row's own
 * checkbox label, never in a neighbour's (runs in the page).
 */
const readSelectCellHits = (): CellHits[] | null => {
	const root = document.querySelector("#data-table-select-demo .data-table");
	if (!root) return null;
	const rows = [...root.querySelectorAll(".data-table-table tbody tr")];
	const labels = rows.map((row) => row.querySelector(".data-table-select .checkbox"));
	return rows.map((row, index) => {
		const cell = row.querySelector(".data-table-select");
		const own = labels.at(index) ?? null;
		if (!(cell instanceof HTMLElement) || !(own instanceof HTMLElement)) {
			return { own: [false, false, false, false], foreign: [false, false, false, false] };
		}
		const box = cell.getBoundingClientRect();
		const ownHits: boolean[] = [];
		const foreignHits: boolean[] = [];
		for (const [x, y] of [
			[box.left + 3, box.top + 3],
			[box.right - 3, box.top + 3],
			[box.left + 3, box.bottom - 3],
			[box.right - 3, box.bottom - 3],
		] as const) {
			const top = document.elementFromPoint(x, y);
			ownHits.push(top !== null && (top === own || own.contains(top)));
			foreignHits.push(
				labels.some((label, other) => {
					if (other === index || !(label instanceof HTMLElement)) return false;
					return top !== null && (top === label || label.contains(top));
				}),
			);
		}
		return { own: ownHits, foreign: foreignHits };
	});
};

/** Select cell + checkbox-box rects, sampled identically under touch and fine pointers. */
const readSelectRects = (): { cells: Array<Array<number>>; boxes: Array<Array<number>> } | null => {
	const root = document.querySelector("#data-table-select-demo .data-table");
	if (!root) return null;
	// Both maps inline the rounding: page.evaluate serialises only this function, so no
	// outer helper is reachable from here (and a named inner one trips consistent-function-scoping).
	return {
		cells: [...root.querySelectorAll(".data-table-table tbody .data-table-select")].map((el) => {
			const box = el.getBoundingClientRect();
			return [Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)];
		}),
		boxes: [...root.querySelectorAll(".data-table-table tbody .data-table-select .checkbox-box")].map((el) => {
			const box = el.getBoundingClientRect();
			return [Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)];
		}),
	};
};

/** Does the point 4px above the thead's top edge land in the Clear button's band? (runs in the page) */
const readClearBandProbe = (): boolean => {
	const thead = document.querySelector("#data-table-select-demo .data-table-table thead");
	const clear = document.querySelector("#data-table-select-demo .data-table-selection-clear");
	if (!(thead instanceof HTMLElement) || !(clear instanceof HTMLElement)) return false;
	const box = thead.getBoundingClientRect();
	const top = document.elementFromPoint(box.left + box.width / 2, box.top - 4);
	return top !== null && (top === clear || clear.contains(top));
};

type VirtualRead = {
	rowHeight: number | null;
	scrollTop: number | null;
	thTop: number | null;
	scrollerTop: number | null;
	scrollerHeight: number | null;
	borderTop: number | null;
	firstRowTop: number | null;
	firstRowIndex: string | null;
	centreRow: string | null;
	topRow: string | null;
};

/**
 * Sticky-header geometry of the virtual table at the current scroll offset (runs in the page).
 * The expected centre row is derived from the RENDERED geometry (first row's top + measured row
 * height), not from the rowHeight prop, so the check asserts that what a user sees stays
 * consistent with the painted rows even if a hairline border shifts the real row height by 1px.
 */
const readVirtualSticky = (): VirtualRead => {
	const scroller = document.querySelector("#data-table-virtual-demo .data-table-scroll");
	if (!(scroller instanceof HTMLElement)) {
		return {
			rowHeight: null,
			scrollTop: null,
			thTop: null,
			scrollerTop: null,
			scrollerHeight: null,
			borderTop: null,
			firstRowTop: null,
			firstRowIndex: null,
			centreRow: null,
			topRow: null,
		};
	}
	const box = scroller.getBoundingClientRect();
	const th = scroller.querySelector(".data-table-table thead th");
	const firstRow = scroller.querySelector(".data-table-table tbody tr[aria-rowindex]");
	const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
	const row = top instanceof Element ? top.closest("tr[aria-rowindex]") : null;
	const height = firstRow instanceof HTMLElement ? firstRow.getBoundingClientRect().height : null;
	// The row just under the sticky header: what the scrollbar position says is at the top.
	const headBottom = th instanceof HTMLElement ? th.getBoundingClientRect().bottom : box.top;
	const under = document.elementFromPoint(box.left + box.width / 2, headBottom + 2);
	const topRow = under instanceof Element ? under.closest("tr[aria-rowindex]") : null;
	return {
		topRow: topRow?.getAttribute("aria-rowindex") ?? null,
		rowHeight: height === null ? null : Math.round(height * 100) / 100,
		scrollTop: scroller.scrollTop,
		thTop: th instanceof HTMLElement ? th.getBoundingClientRect().top : null,
		scrollerTop: box.top,
		scrollerHeight: box.height,
		borderTop: Number.parseFloat(getComputedStyle(scroller).borderTopWidth),
		firstRowTop: firstRow instanceof HTMLElement ? firstRow.getBoundingClientRect().top : null,
		firstRowIndex: firstRow instanceof HTMLElement ? firstRow.getAttribute("aria-rowindex") : null,
		centreRow: row?.getAttribute("aria-rowindex") ?? null,
	};
};

type CardChip = {
	text: string | null;
	x: number;
	width: number;
	height: number;
	bg: string | null;
	thSort: string | null;
};

/** Card-mode header toolbar of #data-table-select-demo at a narrow width (runs in the page). */
const readCardToolbar = (): {
	hasToolbarAttr: boolean;
	toolbarWidth: number | null;
	toolbarHeight: number | null;
	selectAllX: number | null;
	selectAllOpacity: string | null;
	selectAllWidth: number;
	selectAllHeight: number;
	chips: CardChip[];
} => {
	const table = document.querySelector("#data-table-select-demo .data-table-table");
	const thead = table?.querySelector("thead");
	if (!(table instanceof HTMLElement) || !(thead instanceof HTMLElement)) {
		return {
			hasToolbarAttr: false,
			toolbarWidth: null,
			toolbarHeight: null,
			selectAllX: null,
			selectAllOpacity: null,
			selectAllWidth: 0,
			selectAllHeight: 0,
			chips: [],
		};
	}
	const headBox = thead.getBoundingClientRect();
	const headSelect = thead.querySelector<HTMLElement>(".data-table-select");
	const headBoxEl = headSelect?.querySelector<HTMLElement>(".checkbox-box") ?? null;
	const headRect = headBoxEl?.getBoundingClientRect();
	const chips = [...thead.querySelectorAll<HTMLElement>(".data-table-sort")].map((chip) => {
		const chipBox = chip.getBoundingClientRect();
		const th = chip.closest("th");
		return {
			text: chip.querySelector(".data-table-sort-label")?.textContent ?? null,
			x: chipBox.x,
			width: chipBox.width,
			height: chipBox.height,
			bg: getComputedStyle(chip).backgroundColor,
			thSort: th?.getAttribute("aria-sort") ?? null,
		};
	});
	return {
		hasToolbarAttr: table.hasAttribute("data-card-toolbar"),
		toolbarWidth: headBox.width,
		toolbarHeight: headBox.height,
		selectAllX: headRect ? headRect.x : null,
		selectAllOpacity: headBoxEl ? getComputedStyle(headBoxEl).opacity : null,
		selectAllWidth: headRect ? headRect.width : 0,
		selectAllHeight: headRect ? headRect.height : 0,
		chips,
	};
};

/**
 * Focusable controls inside a visually-hidden card-mode thead would be unreachable traps, so
 * every `.data-table-table thead` on the page is scanned. Native checkbox/radio inputs are
 * skipped: they are the zero-size half of a paired control whose styled box is the visible half.
 */
const readInvisibleTheadControls = (): Array<{ label: string; reason: string }> => {
	const offenders: Array<{ label: string; reason: string }> = [];
	for (const thead of document.querySelectorAll(".data-table-table thead")) {
		for (const el of thead.querySelectorAll<HTMLElement>(
			'button, input:not([type="checkbox"]):not([type="radio"]), a[href], select, textarea, [tabindex]',
		)) {
			const box = el.getBoundingClientRect();
			const style = getComputedStyle(el);
			if (box.width > 0 && box.height > 0 && style.visibility !== "hidden" && style.display !== "none") continue;
			offenders.push({
				label: el.getAttribute("aria-label") ?? (el.textContent || "").trim().slice(0, 24),
				reason: `${String(Math.round(box.width))}x${String(Math.round(box.height))} ${style.visibility}/${style.display}`,
			});
		}
	}
	return offenders;
};

/** Selected first card of #data-table-select-demo in card mode (runs in the page). */
const readCardSelection = (): {
	selectedClass: boolean;
	rowBg: string | null;
	corners: boolean[];
	selectLeft: number | null;
	valueRight: number | null;
	checked: boolean | null;
} => {
	const row = document.querySelector("#data-table-select-demo .data-table-table tbody tr");
	if (!(row instanceof HTMLElement)) {
		return { selectedClass: false, rowBg: null, corners: [], selectLeft: null, valueRight: null, checked: null };
	}
	const box = row.getBoundingClientRect();
	const hit = (x: number, y: number) => {
		const top = document.elementFromPoint(x, y);
		return top !== null && (top === row || row.contains(top));
	};
	const corners = [
		[box.left + 3, box.top + 3],
		[box.right - 3, box.top + 3],
		[box.left + 3, box.bottom - 3],
		[box.right - 3, box.bottom - 3],
	].map(([x, y]) => hit(x, y));
	const selectCell = row.querySelector<HTMLElement>(".data-table-select");
	const valueCell = row.querySelector<HTMLElement>("td:nth-child(2)");
	const input = row.querySelector<HTMLInputElement>(".checkbox-input");
	return {
		selectedClass: row.classList.contains("data-table-row-selected"),
		rowBg: getComputedStyle(row).backgroundColor,
		corners,
		selectLeft: selectCell ? selectCell.getBoundingClientRect().left : null,
		valueRight: valueCell
			? valueCell.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(valueCell).paddingRight || "0")
			: null,
		checked: input ? input.checked : null,
	};
};

/** Table top + count-line height of #data-table-select-demo, sampled around a selection (runs in the page). */
const readSelectionShift = (): { tableTop: number | null; lineHeight: number | null; status: string | null } => {
	const table = document.querySelector("#data-table-select-demo .data-table-table");
	const line = document.querySelector("#data-table-select-demo .data-table-selection");
	return {
		tableTop: table instanceof HTMLElement ? table.getBoundingClientRect().top : null,
		lineHeight: line instanceof HTMLElement ? line.getBoundingClientRect().height : null,
		status: line?.textContent ?? null,
	};
};

/** Region semantics + scroll offset of the virtual scroller without onRowClick (runs in the page). */
const readVirtualRegion = (): {
	role: string | null;
	label: string | null;
	tabIndex: number | null;
	scrollTop: number | null;
} => {
	const el = document.querySelector("#data-table-virtual-demo .data-table-scroll");
	return el instanceof HTMLElement
		? {
				role: el.getAttribute("role"),
				label: el.getAttribute("aria-label"),
				tabIndex: el.tabIndex,
				scrollTop: el.scrollTop,
			}
		: { role: null, label: null, tabIndex: null, scrollTop: null };
};

/** Coercions for `measure` results, which reach `failures` as unknown records. */
const asRecord = (value: unknown): Record<string, unknown> =>
	typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
const stringList = (value: unknown): string[] =>
	Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
const boolList = (value: unknown): boolean[] =>
	Array.isArray(value) ? value.filter((entry): entry is boolean => typeof entry === "boolean") : [];
const recordList = (value: unknown): Array<Record<string, unknown>> =>
	Array.isArray(value)
		? value.filter((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null)
		: [];
const headerList = (value: unknown): Array<Record<string, unknown>> => {
	const headers = asRecord(value).headers;
	return recordList(headers);
};
const hasText = (value: unknown, needle: string): boolean => typeof value === "string" && value.includes(needle);

/** Select-cell corner probes: every corner in its own label, none in a neighbour's. */
const cellHitProblems = (value: unknown): string[] => {
	if (!Array.isArray(value)) return ["no select-cell corner probes were taken"];
	return value.flatMap((entry, index) => {
		const record = asRecord(entry);
		const own = boolList(record.own);
		const foreign = boolList(record.foreign);
		return [
			...(own.length === 4 && own.every(Boolean)
				? []
				: [`select cell ${String(index)}: a 3px-inset corner misses its own checkbox label (${JSON.stringify(own)})`]),
			...(foreign.every((hit) => !hit)
				? []
				: [`select cell ${String(index)}: a corner lands in a neighbour's label (${JSON.stringify(foreign)})`]),
		];
	});
};

/** Interactive control rects + page scrollHeight, sampled identically under touch and fine pointers. */
const measureInteractiveRects = (page: Page) =>
	page.evaluate(
		(sel) => ({
			scrollHeight: document.documentElement.scrollHeight,
			rects: [...document.querySelectorAll<HTMLElement>(sel)]
				.map((el) => el.getBoundingClientRect())
				.filter((box) => box.width > 0 && box.height > 0)
				.map((box) => [box.width, box.height]),
		}),
		`.demo-preview ${TAP_CONTROLS}`,
	);

const rectPairs = (seen: Record<string, unknown>): Array<[number, number]> => {
	const rects = Array.isArray(seen.rects) ? seen.rects : [];
	return rects.filter((pair): pair is [number, number] => Array.isArray(pair) && pair.length === 2);
};

/** Visual boxes must be identical under touch and fine pointers. */
const rectDrift = (touch: Record<string, unknown>, fine: Record<string, unknown>): string[] => {
	const messages: string[] = [];
	const touchRects = rectPairs(touch);
	const fineRects = rectPairs(fine);
	if (touchRects.length !== fineRects.length) {
		messages.push(
			`interactive control count differs: touch ${String(touchRects.length)}, fine ${String(fineRects.length)}`,
		);
	}
	for (const [index, pair] of touchRects.entries()) {
		const other = fineRects.at(index);
		if (!other) break;
		const drift = Math.max(Math.abs(pair[0] - other[0]), Math.abs(pair[1] - other[1]));
		if (drift > 0.5) {
			messages.push(
				`control ${String(index)} changed size: ${String(pair[0])}x${String(pair[1])} under touch vs ${String(other[0])}x${String(other[1])} under fine`,
			);
		}
	}
	if (touch.scrollHeight !== fine.scrollHeight) {
		messages.push(
			`page scrollHeight differs: ${JSON.stringify(touch.scrollHeight)} under touch vs ${JSON.stringify(fine.scrollHeight)} under fine`,
		);
	}
	return messages;
};

type HitSample = { name: string; centre: boolean; corners: boolean[] };

const isHitSample = (value: unknown): value is HitSample => {
	if (typeof value !== "object" || value === null) return false;
	if (!("name" in value) || !("centre" in value) || !("corners" in value)) return false;
	return (
		typeof value.name === "string" &&
		typeof value.centre === "boolean" &&
		Array.isArray(value.corners) &&
		value.corners.every((corner) => typeof corner === "boolean")
	);
};

/**
 * Centre + 3px-inset corners of every interactive control must resolve to the control itself.
 * One exception, documented in D5 rule 4: stacked Checkbox/Toggle rows may overlap; the later
 * sibling wins the shared band, so a corner of the earlier control may resolve to the later one.
 */
const noSteal = async (page: Page, within?: string): Promise<Record<string, unknown>> => {
	const selector = within ? `${within} ${TAP_CONTROLS}` : `.demo-preview ${TAP_CONTROLS}`;
	const count = await page.locator(selector).count();
	const samples: unknown[] = [];
	for (let index = 0; index < count; index += 1) {
		samples.push(
			await page.evaluate(
				({ sel, i }) => {
					const el = [...document.querySelectorAll(sel)].at(i);
					if (!(el instanceof HTMLElement)) return null;
					const box = el.getBoundingClientRect();
					if (box.width === 0 || box.height === 0) return null;
					const style = getComputedStyle(el);
					if (style.visibility === "hidden" || style.display === "none") return null;
					// A disabled control is inert by design (pointer-events: none): nothing to steal or hit.
					if (el.matches(":disabled, [aria-disabled='true']") || style.pointerEvents === "none") return null;
					el.scrollIntoView({ block: "center", inline: "center" });
					const after = el.getBoundingClientRect();
					const hitSelf = (x: number, y: number): boolean => {
						const top = document.elementFromPoint(x, y);
						if (top === null) return false;
						if (top === el || el.contains(top)) return true;
						// D5 rule 4: the later sibling of a stacked Checkbox/Toggle pair wins the shared
						// band, so a corner of the earlier control may resolve to the later one.
						const stackedPair =
							el instanceof HTMLElement &&
							top instanceof HTMLElement &&
							(el.classList.contains("checkbox") || el.classList.contains("toggle")) &&
							(top.classList.contains("checkbox") || top.classList.contains("toggle"));
						return stackedPair && (el.compareDocumentPosition(top) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
					};
					// 3px in: a 1px inset falls outside a 4px border-radius curve, where even the control's
					// own border box doesn't hit-test (on fine pointers too), so it would resolve to the parent.
					const inset = Math.min(3, after.width / 2, after.height / 2);
					const corners: Array<[number, number]> = [
						[after.x + inset, after.y + inset],
						[after.x + after.width - inset, after.y + inset],
						[after.x + inset, after.y + after.height - inset],
						[after.x + after.width - inset, after.y + after.height - inset],
					];
					return {
						name: el.getAttribute("aria-label") || (el.textContent || "").trim().slice(0, 24),
						centre: hitSelf(after.x + after.width / 2, after.y + after.height / 2),
						corners: corners.map(([corner_x, corner_y]) => hitSelf(corner_x, corner_y)),
					};
				},
				{ sel: selector, i: index },
			),
		);
	}
	return { samples };
};

const noStealFailures = (seen: Record<string, unknown>, route: string): string[] => {
	const samples = Array.isArray(seen.samples) ? seen.samples : [];
	if (samples.length === 0) return [`no interactive controls found on the ${route} page`];
	return samples.flatMap((sample, index) => {
		if (!isHitSample(sample)) return [];
		const label = sample.name === "" ? `control ${String(index)}` : sample.name;
		return [
			...(sample.centre ? [] : [`${label} [${route}]: centre resolves to another element`]),
			...sample.corners.flatMap((hit, corner) =>
				hit ? [] : [`${label} [${route}]: corner ${String(corner)} resolves to another element`],
			),
		];
	});
};

const tapVisualRoutes: Array<{ slug: string; prepare?: Prepare }> = [
	...["button", "segmented-control", "checkbox", "badge", "pagination", "nav-list", "tabs"].map((slug) => ({ slug })),
	{ slug: "modal", prepare: openBasicModal },
	{ slug: "dropdown", prepare: openShortcutsMenu },
];

const tapVisualChecks: Check[] = tapVisualRoutes.map(({ slug, prepare }) => ({
	name: `tap-visual-unchanged-${slug}`,
	route: `${BASE}/components/${slug}/`,
	viewport: MOBILE,
	touch: true,
	compareFine: true,
	prepare,
	measure: measureInteractiveRects,
	failures: (touch, fine) => rectDrift(touch, fine),
}));

const noStealRoutes: Array<{ slug: string; prepare?: Prepare; within?: string }> = [
	...[
		"button",
		"pagination",
		"segmented-control",
		"checkbox",
		"toggle",
		"badge",
		"chip-input",
		"banner",
		"code-block",
		"collapsible",
	].map((slug) => ({ slug })),
	// The open basic modal covers the rest of the page, so only the dialog's own controls are sampled.
	{ slug: "modal", prepare: openBasicModal, within: "dialog[open]" },
];

const tapNoStealChecks: Check[] = noStealRoutes.map(({ slug, prepare, within }) => ({
	name: `tap-no-steal-${slug}`,
	route: `${BASE}/components/${slug}/`,
	viewport: MOBILE,
	touch: true,
	prepare,
	measure: (page) => noSteal(page, within),
	failures: (seen) => noStealFailures(seen, slug),
}));

// --- JsonTree + LogViewer checks (tier 3, task 2.4) ---------------------------

const JSON_TREE = "#json-tree-demo";
const LOG_VIEWER = "#log-viewer-demo";
const DIFF_VIEW = "#diff-view-demo";
const DIFF_SPLIT = "#diff-view-split-demo";

const STAGES_PREVIEW = '[{name: "staging", traffic: 0, bake: "0m"}, {…}, {…}, {…}]';
const STAGE_PREVIEWS = [
	'{name: "staging", traffic: 0, bake: "0m"}',
	'{name: "onebox", traffic: 1, bake: "30m"}',
	'{name: "wave1", traffic: 10, bake: "1h"}',
	'{name: "full", traffic: 100, bake: "0m"}',
];

type TreeRowRead = {
	id: string | null;
	label: string | null;
	expanded: string | null;
	active: boolean;
	tabIndex: number | null;
	preview: string | null;
	previewColour: string | null;
	value: string | null;
	valueColour: string | null;
	fontStyle: string | null;
	mainBg: string | null;
	mainOutline: string | null;
	mainOutlineOffset: string | null;
	mainOutlineColour: string | null;
};

/** One JsonTree row (a .tree-node[data-tree-id]) in the given demo section; runs in the page. */
const readTreeRow = (input: { scope: string; id: string }): TreeRowRead | null => {
	const row = document.querySelector<HTMLElement>(`${input.scope} [data-tree-id="${input.id}"]`);
	if (!row) return null;
	const main = row.querySelector<HTMLElement>(":scope > .tree-main");
	const preview = main?.querySelector<HTMLElement>(".json-tree-preview") ?? null;
	const value = main?.querySelector<HTMLElement>(".json-tree-value") ?? null;
	const style = main ? getComputedStyle(main) : null;
	return {
		id: row.getAttribute("data-tree-id"),
		label: row.getAttribute("aria-label"),
		expanded: row.getAttribute("aria-expanded"),
		active: document.activeElement === row,
		tabIndex: row.tabIndex,
		preview: preview?.textContent ?? null,
		previewColour: preview ? getComputedStyle(preview).color : null,
		value: value?.textContent ?? null,
		valueColour: value ? getComputedStyle(value).color : null,
		fontStyle: value ? getComputedStyle(value).fontStyle : null,
		mainBg: style ? style.backgroundColor : null,
		mainOutline: style ? style.outlineStyle : null,
		mainOutlineOffset: style ? style.outlineOffset : null,
		mainOutlineColour: style ? style.outlineColor : null,
	};
};

const readCopyButtons = (scope: string): { value: number; path: number } => ({
	value: document.querySelectorAll(`${scope} .tree-actions button[aria-label="Copy value"]`).length,
	path: document.querySelectorAll(`${scope} .tree-actions button[aria-label="Copy path"]`).length,
});

/** scrollWidth/clientWidth of every preview span in the narrow demo (runs in the page). */
const readNarrowPreviews = (
	scope: string,
): { previews: Array<{ scrollWidth: number; clientWidth: number }>; overflows: number; pageScrollWidth: number } => {
	const section = document.querySelector(scope);
	const rows = [...(section?.querySelectorAll<HTMLElement>(".tree-node") ?? [])];
	return {
		previews: [...(section?.querySelectorAll<HTMLElement>(".json-tree-preview") ?? [])].map((el) => ({
			scrollWidth: el.scrollWidth,
			clientWidth: el.clientWidth,
		})),
		overflows: rows.filter((row) => row.getBoundingClientRect().right > window.innerWidth + 0.5).length,
		pageScrollWidth: document.documentElement.scrollWidth,
	};
};

type LogStateRead = {
	anchor: string | null;
	scrollTop: number | null;
	scrollHeight: number | null;
	clientHeight: number | null;
	following: boolean;
	pill: string | null;
	pillRight: number | null;
	pillBottom: number | null;
	setsize: number | null;
	lineCount: number;
	heights: Array<number>;
	firstPosinset: number | null;
	lastPosinset: number | null;
	lastTop: number | null;
	lastBottom: number | null;
	viewportTop: number | null;
	viewportRight: number | null;
	viewportBottom: number | null;
	topLinePosinset: number | null;
	levels: { debug: number; info: number; warn: number; error: number };
};

/** Full native state of one LogViewer demo (runs in the page). */
const readLogState = (scope: string): LogStateRead => {
	const viewport = document.querySelector<HTMLElement>(`${scope} .log-viewer-viewport`);
	if (!viewport) {
		return {
			anchor: null,
			scrollTop: null,
			scrollHeight: null,
			clientHeight: null,
			following: false,
			pill: null,
			pillRight: null,
			pillBottom: null,
			setsize: null,
			lineCount: 0,
			heights: [],
			firstPosinset: null,
			lastPosinset: null,
			lastTop: null,
			lastBottom: null,
			viewportTop: null,
			viewportRight: null,
			viewportBottom: null,
			topLinePosinset: null,
			levels: { debug: 0, info: 0, warn: 0, error: 0 },
		};
	}
	const root = viewport.closest<HTMLElement>(".log-viewer");
	const box = viewport.getBoundingClientRect();
	const lines = [...viewport.querySelectorAll<HTMLLIElement>("li.log-viewer-line")];
	const first = lines.at(0) ?? null;
	const last = lines.at(-1) ?? null;
	const pill = document.querySelector<HTMLElement>(`${scope} .log-viewer-pill`);
	const pillBox = pill ? pill.getBoundingClientRect() : null;
	const setsize = last?.getAttribute("aria-setsize");
	const probe = document.elementFromPoint(box.x + box.width / 2, box.top + 3);
	const probeLine = probe instanceof Element ? probe.closest("li.log-viewer-line") : null;
	const levels = { debug: 0, info: 0, warn: 0, error: 0 };
	for (const line of lines) {
		const level = line.querySelector(".log-viewer-level");
		if (level instanceof HTMLElement) {
			if (level.classList.contains("log-viewer-level-debug")) levels.debug += 1;
			if (level.classList.contains("log-viewer-level-info")) levels.info += 1;
			if (level.classList.contains("log-viewer-level-warn")) levels.warn += 1;
			if (level.classList.contains("log-viewer-level-error")) levels.error += 1;
		}
	}
	return {
		anchor: getComputedStyle(viewport).overflowAnchor,
		scrollTop: viewport.scrollTop,
		scrollHeight: viewport.scrollHeight,
		clientHeight: viewport.clientHeight,
		following: root?.hasAttribute("data-following") ?? false,
		pill: pill?.textContent ?? null,
		pillRight: pillBox ? pillBox.right : null,
		pillBottom: pillBox ? pillBox.bottom : null,
		setsize: setsize === null || setsize === undefined ? null : Number(setsize),
		lineCount: lines.length,
		heights: lines.map((line) => line.getBoundingClientRect().height),
		firstPosinset: first ? Number(first.getAttribute("aria-posinset")) : null,
		lastPosinset: last ? Number(last.getAttribute("aria-posinset")) : null,
		lastTop: last ? last.getBoundingClientRect().top : null,
		lastBottom: last ? last.getBoundingClientRect().bottom : null,
		viewportTop: box.top,
		viewportRight: box.right,
		viewportBottom: box.bottom,
		topLinePosinset: probeLine ? Number(probeLine.getAttribute("aria-posinset")) : null,
		levels,
	};
};

type DiffStateRead = {
	rowCount: number;
	foldLabel: string | null;
	foldExpanded: boolean | null;
	classes: string[];
	marks: string[];
	srPrefixes: string[];
	scrollWidth: number | null;
	clientWidth: number | null;
	pageOverflow: boolean;
	focusClass: string | null;
};

/** Full state of one DiffView demo (runs in the page). */
const readDiffState = (scope: string): DiffStateRead => {
	const scroll = document.querySelector<HTMLElement>(`${scope} .diff-view-scroll`);
	const foldButton = document.querySelector<HTMLButtonElement>(`${scope} .diff-fold-btn`);
	const rows = [...document.querySelectorAll<HTMLTableRowElement>(`${scope} tbody tr`)];
	return {
		rowCount: rows.length,
		foldLabel: foldButton?.querySelector(".diff-fold-label")?.textContent ?? null,
		foldExpanded: foldButton ? foldButton.getAttribute("aria-expanded") === "true" : null,
		classes: rows.map((row) => row.className),
		marks: rows.map((row) => row.querySelector(".diff-mark-glyph")?.textContent ?? ""),
		srPrefixes: rows.map((row) => row.querySelector(".sr-only")?.textContent ?? ""),
		scrollWidth: scroll?.scrollWidth ?? null,
		clientWidth: scroll?.clientWidth ?? null,
		pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
		focusClass: document.activeElement?.className ?? null,
	};
};

/** px a LogViewer viewport sits above its native bottom (scrollHeight − clientHeight − scrollTop). */
const aboveNativeBottom = (seen: Record<string, unknown>): number | null =>
	typeof seen.scrollHeight === "number" && typeof seen.clientHeight === "number" && typeof seen.scrollTop === "number"
		? seen.scrollHeight - seen.clientHeight - seen.scrollTop
		: null;

/** The pill rect must sit at the viewport's bottom-right corner (±20px of each edge). */
const pillBottomRightFailures = (which: Record<string, unknown>): string[] =>
	typeof which.pillRight === "number" &&
	typeof which.pillBottom === "number" &&
	typeof which.viewportRight === "number" &&
	typeof which.viewportBottom === "number" &&
	which.pillRight <= which.viewportRight + 1 &&
	which.pillRight >= which.viewportRight - 20 &&
	which.pillBottom <= which.viewportBottom + 1 &&
	which.pillBottom >= which.viewportBottom - 20
		? []
		: ["the pill does not sit at the viewport's bottom-right"];

/** Computed outline ring of one element (runs in the page). */
const readOutlineRing = (
	selector: string,
): { outline: string | null; offset: string | null; colour: string | null } => {
	const el = document.querySelector(selector);
	return el instanceof HTMLElement
		? {
				outline: getComputedStyle(el).outlineStyle,
				offset: getComputedStyle(el).outlineOffset,
				colour: getComputedStyle(el).outlineColor,
			}
		: { outline: null, offset: null, colour: null };
};

/** Hover state of one JsonTree row: its own tint and its own actions only (runs in the page). */
const readJsonHoverRow = (id: string): { mainBg: string | null; actionOpacity: string | null } | null => {
	const row = document.querySelector<HTMLElement>(`#json-tree-demo [data-tree-id="${id}"]`);
	if (!row) return null;
	const main = row.querySelector<HTMLElement>(":scope > .tree-main");
	const actions = main?.querySelector<HTMLElement>(":scope > .tree-col .tree-actions") ?? null;
	return {
		mainBg: main ? getComputedStyle(main).backgroundColor : null,
		actionOpacity: actions ? getComputedStyle(actions).opacity : null,
	};
};

/** Actions geometry of the narrow demo's root row + page-wide key truncation (runs in the page). */
const readJsonActionsGeometry = (): {
	actionsPosition: string | null;
	actionsOpacity: string | null;
	contentGap: number | null;
	keys: number;
	truncatedKeys: number;
} => {
	const row = document.querySelector('#json-tree-narrow-demo [data-tree-id=""]');
	const main = row?.querySelector<HTMLElement>(":scope > .tree-main") ?? null;
	const line = main?.querySelector<HTMLElement>(":scope .tree-line") ?? null;
	const content = line?.querySelector<HTMLElement>(":scope .tree-content") ?? null;
	const actions = main?.querySelector<HTMLElement>(":scope .tree-actions") ?? null;
	const keys = [...document.querySelectorAll<HTMLElement>(".json-tree .json-tree-key")];
	return {
		actionsPosition: actions ? getComputedStyle(actions).position : null,
		actionsOpacity: actions ? getComputedStyle(actions).opacity : null,
		contentGap: line && content ? line.getBoundingClientRect().right - content.getBoundingClientRect().right : null,
		keys: keys.length,
		truncatedKeys: keys.filter((key) => key.scrollWidth > key.clientWidth + 0.5).length,
	};
};

/** Whether one JsonTree row's copy buttons currently flash the check icon (runs in the page). */
const readJsonCopyFlash = (id: string): { valueFlash: boolean; pathFlash: boolean } | null => {
	const row = document.querySelector<HTMLElement>(`#json-tree-demo [data-tree-id="${id}"]`);
	if (!row) return null;
	const main = row.querySelector<HTMLElement>(":scope > .tree-main");
	const flash = (label: string): boolean => {
		const button = main?.querySelector<HTMLButtonElement>(`:scope .tree-actions button[aria-label="${label}"]`) ?? null;
		return button !== null && button.querySelector(".json-tree-copied") !== null;
	};
	return { valueFlash: flash("Copy value"), pathFlash: flash("Copy path") };
};

// --- Waterfall checks (tier 3, task 4.1) --------------------------------------

const WATERFALL = "#waterfall-demo";
const WATERFALL_ZOOM = "#waterfall-zoom-demo";
const WATERFALL_COLUMNS = "#waterfall-columns-demo";

type WaterfallBarRead = {
	durationFits: boolean;
	id: string | null;
	dLeft: number;
	dWidth: number;
	cssStart: number;
	cssSize: number;
};

/** Every drawn bar's native box against its --waterfall-start/size inside the lane's padding box (runs in the page). */
const readWaterfallBars = (scope: string): WaterfallBarRead[] => {
	const bars = [...document.querySelectorAll<HTMLElement>(`${scope} tr[data-waterfall-id] .waterfall-bar`)];
	return bars.map((bar) => {
		const lane = bar.closest<HTMLElement>(".waterfall-lane");
		const cssStart = Number.parseFloat(bar.style.getPropertyValue("--waterfall-start"));
		const cssSize = Number.parseFloat(bar.style.getPropertyValue("--waterfall-size"));
		const id = bar.closest("tr")?.getAttribute("data-waterfall-id") ?? null;
		if (!lane) return { id, dLeft: Number.NaN, dWidth: Number.NaN, cssStart, cssSize, durationFits: false };
		const laneRect = lane.getBoundingClientRect();
		const duration = lane.querySelector(".waterfall-dur")?.getBoundingClientRect();
		const box = bar.getBoundingClientRect();
		const innerLeft = laneRect.left + lane.clientLeft;
		return {
			id,
			dLeft: box.left - (innerLeft + (cssStart / 100) * lane.clientWidth),
			durationFits: !!duration && duration.left >= box.right && duration.right <= laneRect.right,
			dWidth: box.width - Math.max((cssSize / 100) * lane.clientWidth, 2),
			cssStart,
			cssSize,
		};
	});
};

const waterfallBarFailures = (label: string, bars: WaterfallBarRead[], expected_count: number): string[] => [
	...expectEqual(`${label}: drawn bars`, bars.length, expected_count),
	...expectEqual(
		`${label}: no clipped durations`,
		bars.every((bar) => bar.durationFits),
		true,
	),
	...bars.flatMap((bar) =>
		Math.abs(bar.dLeft) <= 1 && Math.abs(bar.dWidth) <= 1
			? []
			: [
					`${label}: bar ${String(bar.id)} is off its css vars by ${String(bar.dLeft)} / ${String(bar.dWidth)}px (start ${String(bar.cssStart)}%, size ${String(bar.cssSize)}%)`,
				],
	),
];

type WaterfallFocusRead = {
	row: string | null;
	cell: number | null;
	tabStops: number;
	rows: number;
	rootExpanded: string | null;
};

/** The native focus position, tab-stop count and row state of the trace demo (runs in the page). */
const readWaterfallFocus = (scope: string): WaterfallFocusRead => {
	const active = document.activeElement;
	const row = active instanceof Element ? active.closest("tr[data-waterfall-id]") : null;
	const cellAttr = active instanceof Element ? active.getAttribute("data-waterfall-cell") : null;
	const stops = [
		...document.querySelectorAll<HTMLElement>(`${scope} tr[data-waterfall-id], ${scope} [data-waterfall-cell]`),
	];
	return {
		row: row?.getAttribute("data-waterfall-id") ?? null,
		cell: row === null ? null : active === row ? -1 : cellAttr === null ? null : Number(cellAttr),
		tabStops: stops.filter((el) => el.tabIndex === 0).length,
		rows: document.querySelectorAll(`${scope} tr[data-waterfall-id]`).length,
		rootExpanded:
			document.querySelector(`${scope} tr[data-waterfall-id="root"]`)?.getAttribute("aria-expanded") ?? null,
	};
};

type WaterfallAnatomyRead = {
	role: string | null;
	groups: number;
	levels: Array<string | null>;
	selectedRows: Array<string | null>;
	vaultTone: string | null;
	durAfterBar: boolean;
	gridcell: string | null;
};

/** Structure and per-row geometry of the trace demo (runs in the page). */
const readWaterfallAnatomy = (scope: string): WaterfallAnatomyRead => {
	const rows = [...document.querySelectorAll<HTMLElement>(`${scope} tr[data-waterfall-id]`)];
	const durAfterBar = rows.every((row) => {
		const bar = row.querySelector(".waterfall-bar")?.getBoundingClientRect();
		const dur = row.querySelector(".waterfall-dur")?.getBoundingClientRect();
		return bar === undefined || dur === undefined || dur.left >= bar.right - 0.5;
	});
	const vault = document.querySelector(`${scope} tr[data-waterfall-id="vault"]`);
	return {
		role: document.querySelector(`${scope} table`)?.getAttribute("role") ?? null,
		groups: document.querySelectorAll(`${scope} [role="group"]`).length,
		levels: rows.map((row) => row.getAttribute("aria-level")),
		selectedRows: rows
			.filter((row) => row.getAttribute("aria-selected") === "true")
			.map((row) => row.getAttribute("data-waterfall-id")),
		vaultTone: vault?.querySelector(".waterfall-bar")?.getAttribute("data-tone") ?? null,
		durAfterBar,
		gridcell: vault?.querySelector(".waterfall-lane")?.getAttribute("aria-label") ?? null,
	};
};

type WaterfallAxisRead = {
	labels: Array<{ text: string; left: number; right: number; edge: string | null }>;
	boxLeft: number;
	boxRight: number;
	pageOverflow: number;
};

/** Visible axis labels (colour not transparent, not data-hidden) with their native rects (runs in the page). */
const readWaterfallAxis = (scope: string): WaterfallAxisRead => {
	const axis = document.querySelector<HTMLElement>(`${scope} .waterfall-axis-cell .time-axis`);
	const box = axis?.getBoundingClientRect();
	const ticks = [...(axis?.querySelectorAll<HTMLElement>(".time-axis-tick") ?? [])];
	const labels = ticks.flatMap((tick) => {
		const label = tick.querySelector<HTMLElement>(".time-axis-label");
		if (!label || tick.hasAttribute("data-hidden")) return [];
		const colour = getComputedStyle(label).color;
		if (colour === "rgba(0, 0, 0, 0)" || colour === "transparent") return [];
		const rect = label.getBoundingClientRect();
		return [{ text: label.textContent, left: rect.left, right: rect.right, edge: tick.getAttribute("data-edge") }];
	});
	return {
		labels,
		boxLeft: box?.left ?? Number.NaN,
		boxRight: box?.right ?? Number.NaN,
		pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
	};
};

const waterfallAxisFailures = (label: string, seen: WaterfallAxisRead): string[] => {
	const sorted = seen.labels.toSorted((a, b) => a.left - b.left);
	const overlaps = sorted.flatMap((current, i) => {
		const next = sorted.at(i + 1);
		return next && current.right > next.left + 0.5 ? [`"${current.text}" overlaps "${next.text}"`] : [];
	});
	const outside = seen.labels.filter(
		(item) => item.edge !== null && (item.left < seen.boxLeft - 0.5 || item.right > seen.boxRight + 0.5),
	);
	return [
		...(seen.labels.length >= 2 ? [] : [`${label}: fewer than two visible tick labels`]),
		...overlaps.map((message) => `${label}: ${message}`),
		...outside.map((item) => `${label}: edge label "${item.text}" leaves the axis box`),
		...(seen.pageOverflow <= 1 ? [] : [`${label}: the page overflows horizontally by ${String(seen.pageOverflow)}px`]),
	];
};

const waterfallPress = async (page: Page, key: string) => {
	await page.keyboard.press(key);
	await settle(page);
};

const waterfallBarChecks: Check[] = [
	{ name: "waterfall-bars", viewport: DESKTOP },
	{ name: "waterfall-bars-390", viewport: MOBILE },
].map(
	({ name, viewport }): Check => ({
		// --waterfall-start/size map to the native bar box at rest and after a range change, with
		// the second capture showing the zoomed range (a span outside it draws no bar).
		name,
		route: `${BASE}/components/waterfall/`,
		viewport,
		measure: async (page, capture) => {
			await page.locator(WATERFALL).scrollIntoViewIfNeeded();
			await settle(page);
			const rest = await page.evaluate(readWaterfallBars, WATERFALL);
			await page.locator(`${WATERFALL_ZOOM} button`).first().click();
			await settle(page);
			await page.locator(WATERFALL_ZOOM).scrollIntoViewIfNeeded();
			const zoomed = await page.evaluate(readWaterfallBars, WATERFALL_ZOOM);
			await capture("zoomed", WATERFALL_ZOOM);
			return { rest, zoomed };
		},
		failures: (seen) => [
			...waterfallBarFailures("rest", seen.rest as WaterfallBarRead[], 7),
			...waterfallBarFailures("zoomed 380–900 ms", seen.zoomed as WaterfallBarRead[], 4),
		],
	}),
);

const waterfallChecks: Check[] = [
	{
		// 7:A anatomy: a flat treegrid (aria-level, no nested groups), the duration label after
		// each bar, the error tone on vault.messages and the controlled selection.
		name: "waterfall",
		route: `${BASE}/components/waterfall/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(WATERFALL).scrollIntoViewIfNeeded();
			await settle(page);
			const seen = await page.evaluate(readWaterfallAnatomy, WATERFALL);
			await capture("anatomy", WATERFALL);
			return { ...seen };
		},
		failures: (seen) => [
			...expectEqual("the table is a treegrid", seen.role, "treegrid"),
			...expectEqual("no nested role=group", seen.groups, 0),
			...expectEqual("aria-level runs 1,2,2,3,3,2,2", seen.levels, ["1", "2", "2", "3", "3", "2", "2"]),
			...expectEqual("the demo selects vault", seen.selectedRows, ["vault"]),
			...expectEqual("the errored span is tone-marked", seen.vaultTone, "error"),
			...expectEqual("every duration label sits after its bar", seen.durAfterBar, true),
			...expectEqual("the bar gridcell is named", seen.gridcell, "starts at 400 ms, lasts 470 ms"),
		],
	},
	{
		// APG treegrid, rows first: Right enters the cells, Left walks back out then collapses, a
		// leaf's Left goes to the parent, typeahead and PageDown jump rows, one tab stop throughout.
		name: "waterfall-keyboard",
		route: `${BASE}/components/waterfall/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const focus = await probeColor(page, "var(--focus)");
			await page.locator(WATERFALL).scrollIntoViewIfNeeded();
			await page.evaluate(() =>
				document.querySelector<HTMLElement>('#waterfall-demo tr[data-waterfall-id="root"]')?.focus(),
			);
			await settle(page);
			const start = await page.evaluate(readWaterfallFocus, WATERFALL);
			await waterfallPress(page, "ArrowDown");
			const down = await page.evaluate(readWaterfallFocus, WATERFALL);
			await waterfallPress(page, "ArrowRight");
			const header = await page.evaluate(readWaterfallFocus, WATERFALL);
			await waterfallPress(page, "ArrowRight");
			const lane = await page.evaluate(readWaterfallFocus, WATERFALL);
			const ring = await page.evaluate(readOutlineRing, `${WATERFALL} tr[data-waterfall-id="grants"] .waterfall-lane`);
			await capture("lane-focus", WATERFALL);
			await waterfallPress(page, "Escape");
			const escaped = await page.evaluate(readWaterfallFocus, WATERFALL);
			await waterfallPress(page, "ArrowLeft");
			const parent = await page.evaluate(readWaterfallFocus, WATERFALL);
			await waterfallPress(page, "ArrowLeft");
			const collapsed = await page.evaluate(readWaterfallFocus, WATERFALL);
			await capture("collapsed", WATERFALL);
			await waterfallPress(page, "ArrowRight");
			const expanded = await page.evaluate(readWaterfallFocus, WATERFALL);
			await waterfallPress(page, "v");
			const typed = await page.evaluate(readWaterfallFocus, WATERFALL);
			await waterfallPress(page, "PageDown");
			const paged = await page.evaluate(readWaterfallFocus, WATERFALL);
			await waterfallPress(page, "Home");
			const home = await page.evaluate(readWaterfallFocus, WATERFALL);
			return { focus, start, down, header, lane, ring, escaped, parent, collapsed, expanded, typed, paged, home };
		},
		failures: (seen) => {
			const at = (key: string): WaterfallFocusRead => seen[key] as WaterfallFocusRead;
			const ring = asRecord(seen.ring);
			const where = (key: string): [string | null, number | null] => [at(key).row, at(key).cell];
			return [
				...expectEqual("start: the root row is focused", where("start"), ["root", -1]),
				...expectEqual("ArrowDown moves to the next row", where("down"), ["grants", -1]),
				...expectEqual("ArrowRight enters the rowheader", where("header"), ["grants", 0]),
				...expectEqual("ArrowRight again lands in the bar lane", where("lane"), ["grants", 1]),
				...expectEqual("Escape returns to the row", where("escaped"), ["grants", -1]),
				...expectEqual("ArrowLeft on a leaf moves to its parent", where("parent"), ["root", -1]),
				...expectEqual("ArrowLeft on an open parent collapses it in place", where("collapsed"), ["root", -1]),
				...expectEqual(
					"collapsed: aria-expanded false and one row",
					[at("collapsed").rootExpanded, at("collapsed").rows],
					["false", 1],
				),
				...expectEqual(
					"ArrowRight on a closed parent expands in place",
					[at("expanded").rootExpanded, at("expanded").rows, ...where("expanded")],
					["true", 7, "root", -1],
				),
				...expectEqual("typeahead v jumps to vault.messages", where("typed"), ["vault", -1]),
				...expectEqual("PageDown clamps to the last row", where("paged"), ["pulse", -1]),
				...expectEqual("Home returns to the first row", where("home"), ["root", -1]),
				...[
					"start",
					"down",
					"header",
					"lane",
					"escaped",
					"parent",
					"collapsed",
					"expanded",
					"typed",
					"paged",
					"home",
				].flatMap((key) =>
					at(key).tabStops === 1 ? [] : [`${key}: ${String(at(key).tabStops)} tab stops, expected exactly 1`],
				),
				...expectEqual("the focused lane cell has an inset ring", [ring.outline, ring.offset], ["solid", "-2px"]),
				...expectEqual("the ring colour is --focus", ring.colour, seen.focus),
			];
		},
	},
	{
		// At 390 no two visible tick labels overlap and the edge labels stay inside the axis box
		// (the middle labels hide under the narrow-container query, their marks stay).
		name: "waterfall-axis-390",
		route: `${BASE}/components/waterfall/`,
		viewport: MOBILE,
		measure: async (page, capture) => {
			await page.locator(WATERFALL).scrollIntoViewIfNeeded();
			await settle(page);
			const trace = await page.evaluate(readWaterfallAxis, WATERFALL);
			await capture("axis", WATERFALL);
			await page.locator(WATERFALL_COLUMNS).scrollIntoViewIfNeeded();
			const columns = await page.evaluate(readWaterfallAxis, WATERFALL_COLUMNS);
			await capture("axis-columns", WATERFALL_COLUMNS);
			return { trace, columns };
		},
		failures: (seen) => [
			...waterfallAxisFailures("trace", seen.trace as WaterfallAxisRead),
			...waterfallAxisFailures("columns", seen.columns as WaterfallAxisRead),
		],
	},
	...waterfallBarChecks,
];

// CalendarHeatmap: the demo's fixed data ends on 2026-12-17, so the roving tab stop and the
// day after it are pinned expectations.
const HEATMAP = "#calendar-heatmap-demo";
const HEATMAP_YEAR = "#calendar-heatmap-year-demo";

/** Roving tab stop, readout and level histogram of one heatmap demo (runs in the page). */
const readHeatState = (
	scope: string,
): {
	roving: string | null;
	readout: string | null;
	levelCounts: Record<string, number>;
} => {
	const root = document.querySelector(scope);
	if (root === null) return { roving: null, readout: null, levelCounts: {} };
	const levelCounts: Record<string, number> = {};
	for (const cell of root.querySelectorAll<HTMLElement>(".calendar-heatmap-day")) {
		const level = [...cell.classList].find((name) => name.startsWith("calendar-heatmap-l")) ?? "none";
		levelCounts[level] = (levelCounts[level] ?? 0) + 1;
	}
	return {
		roving: root.querySelector('[data-roving="true"]')?.getAttribute("data-date") ?? null,
		readout: root.querySelector(".calendar-heatmap-readout")?.textContent ?? null,
		levelCounts,
	};
};

/** Overflow of the year heatmap's internal scroller vs the PAGE (runs in the page). */
const readHeatScroll = (scope: string): { scrollWidth: number; clientWidth: number; pageOverflow: number } => {
	const scroller = document.querySelector(`${scope} .calendar-heatmap-scroll`);
	return {
		scrollWidth: scroller?.scrollWidth ?? 0,
		clientWidth: scroller?.clientWidth ?? 0,
		pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
	};
};

/** Focus the roving cell and press one key, then let the flush + scroll settle. */
const pressHeatKey = async (page: Page, scope: string, key: string) => {
	await page.locator(`${scope} [data-roving="true"]`).focus();
	await page.keyboard.press(key);
	await settle(page);
};

// --- ImpactPreview checks (1.3.0) [anchor: impact-preview] -----------------------
// The demo's main fixture (#impact-preview-demo): 1 removed, 9 added (4 shown), 6 unchanged, so the
// closed list is 7 lines (removed + 4 added + 2 folds) and the added fold opens onto 5 more.
// Each failure message says which layer broke: "demo fixture" = the demo, "check" = this probe,
// anything else = the component.

const IMPACT = "#impact-preview-demo";

type ImpactState = {
	lineCount: number;
	foldCount: number;
	expanded: (string | null)[];
	roles: (string | null)[];
	afterFold: string[];
	focusOnFirstFold: boolean;
	summary: string | null;
	stats: string | null;
	pageOverflow: number;
};

/** One read of the ImpactPreview under `scope` (runs in the page). */
const readImpactState = (scope: string): ImpactState => {
	const root = document.querySelector(`${scope} .impact-preview`);
	const items = [...(root?.querySelectorAll<HTMLElement>(".impact-preview-lines > li") ?? [])];
	const buttons = [...(root?.querySelectorAll<HTMLButtonElement>(".impact-preview-fold-btn") ?? [])];
	const foldAt = items.findIndex((item) => item.classList.contains("impact-preview-fold"));
	return {
		lineCount: items.length,
		foldCount: buttons.length,
		expanded: buttons.map((button) => button.getAttribute("aria-expanded")),
		roles: buttons.map((button) => button.querySelector(".impact-preview-role")?.textContent ?? null),
		afterFold: items
			.slice(foldAt + 1, foldAt + 6)
			.map((item) => item.querySelector(".sr-only")?.textContent ?? item.className),
		focusOnFirstFold: buttons.length > 0 && document.activeElement === buttons.at(0),
		summary: root?.querySelector(".impact-preview-header .sr-only")?.textContent ?? null,
		stats: root?.querySelector(".impact-preview-stats")?.textContent ?? null,
		pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
	};
};

type ImpactTones = {
	removed: string | null;
	added: string | null;
	fold: string | null;
	probeRemoved: string;
	probeAdded: string;
	probeFold: string;
	roleOpacity: string | null;
	roleColor: string | null;
	lineColor: string | null;
};

/** Computed tone backgrounds of the demo's lines next to bare DiffView-class probes (runs in the page). */
const readImpactTones = (scope: string): ImpactTones => {
	const root = document.querySelector(`${scope} .impact-preview`);
	const lines = [
		".impact-preview-line.diff-line-removed",
		".impact-preview-line.diff-line-added",
		".impact-preview-fold",
	].map((selector) => {
		const el = root?.querySelector(selector);
		return el ? getComputedStyle(el).backgroundColor : null;
	});
	const probes = ["diff-line-removed", "diff-line-added", "diff-line-fold"].map((name) => {
		const el = document.createElement("div");
		el.className = name;
		document.body.append(el);
		const color = getComputedStyle(el).backgroundColor;
		el.remove();
		return color;
	});
	const removedLine = root?.querySelector(".impact-preview-line.diff-line-removed") ?? null;
	const role = removedLine?.querySelector(".impact-preview-role") ?? null;
	return {
		removed: lines.at(0) ?? null,
		added: lines.at(1) ?? null,
		fold: lines.at(2) ?? null,
		probeRemoved: probes.at(0) ?? "",
		probeAdded: probes.at(1) ?? "",
		probeFold: probes.at(2) ?? "",
		roleOpacity: role ? getComputedStyle(role).opacity : null,
		roleColor: role ? getComputedStyle(role).color : null,
		lineColor: removedLine ? getComputedStyle(removedLine).color : null,
	};
};

type ImpactNarrow = {
	textClipped: boolean;
	textOverflow: string | null;
	roleInside: boolean;
	rootWidth: number;
	viewport: number;
	pageOverflow: number;
};

/** The removed line's clip state and whether its role column stayed inside the box (runs in the page). */
const readImpactNarrow = (scope: string): ImpactNarrow => {
	const root = document.querySelector(`${scope} .impact-preview`);
	const text = root?.querySelector<HTMLElement>(".impact-preview-line.diff-line-removed .impact-preview-text") ?? null;
	const role = root?.querySelector(".impact-preview-line.diff-line-removed .impact-preview-role") ?? null;
	const box = root?.getBoundingClientRect();
	const roleBox = role?.getBoundingClientRect();
	return {
		textClipped: text ? text.scrollWidth > text.clientWidth : false,
		textOverflow: text ? getComputedStyle(text).textOverflow : null,
		roleInside: box && roleBox ? roleBox.right <= box.right + 0.5 && roleBox.left >= box.left : false,
		rootWidth: box?.width ?? 0,
		viewport: window.innerWidth,
		pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
	};
};

const impactPreviewChecks: Check[] = [
	{
		// Clicking the added fold: 5 hidden people appear AFTER the same button, which stays focused and
		// reads collapse; clicking again restores the closed list. Also pins the demo fixture's counts.
		name: "impact-preview-fold",
		route: `${BASE}/components/impact-preview/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(IMPACT).scrollIntoViewIfNeeded();
			const closed = await page.evaluate(readImpactState, IMPACT);
			await capture("closed", IMPACT);
			await page.locator(`${IMPACT} .impact-preview-fold-btn`).first().click();
			await settle(page);
			const open = await page.evaluate(readImpactState, IMPACT);
			await capture("expanded", IMPACT);
			await page.locator(`${IMPACT} .impact-preview-fold-btn`).first().click();
			await settle(page);
			const reclosed = await page.evaluate(readImpactState, IMPACT);
			return { closed, open, reclosed };
		},
		failures: (seen) => {
			const closed = asRecord(seen.closed);
			const open = asRecord(seen.open);
			const reclosed = asRecord(seen.reclosed);
			return [
				...expectEqual(
					"demo fixture: closed, the list is removed + 4 added + 2 folds",
					[closed.lineCount, closed.foldCount, closed.expanded],
					[7, 2, ["false", "false"]],
				),
				...expectEqual(
					"demo fixture: header summary and counts",
					[closed.summary, closed.stats],
					["1 loses access, 9 gain access, 6 unchanged", "−1+96 unchanged"],
				),
				...expectEqual(
					"opening the added fold flips aria-expanded and the label",
					[open.expanded, open.roles],
					[
						["true", "false"],
						["collapse", "expand"],
					],
				),
				...expectEqual("the 5 hidden people appear after the fold button", open.lineCount, 12),
				...expectEqual(
					"every revealed line carries its sr-only prefix",
					open.afterFold,
					Array.from({ length: 5 }, () => "gains access: "),
				),
				...expectEqual("the fold button keeps focus after opening", open.focusOnFirstFold, true),
				...expectEqual(
					"closing it again restores the list",
					[reclosed.lineCount, reclosed.expanded, reclosed.roles],
					[7, ["false", "false"], ["expand", "expand"]],
				),
			];
		},
	},
	{
		// The tones are DiffView's: a removed/added/fold line computes the same background as a bare
		// element carrying the shared class (so ImpactPreview never re-declared them), and the dim
		// role text is a colour mix, not opacity.
		name: "impact-preview-tones",
		route: `${BASE}/components/impact-preview/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(IMPACT).scrollIntoViewIfNeeded();
			const tones = await page.evaluate(readImpactTones, IMPACT);
			await capture("tones", IMPACT);
			return { ...tones };
		},
		failures: (seen) => [
			...expectEqual("removed line background equals DiffView's .diff-line-removed", seen.removed, seen.probeRemoved),
			...expectEqual("added line background equals DiffView's .diff-line-added", seen.added, seen.probeAdded),
			...expectEqual("fold row background equals DiffView's .diff-line-fold", seen.fold, seen.probeFold),
			...(seen.probeRemoved !== seen.probeAdded
				? []
				: ["check: the removed and added probes computed the same colour, so the comparison proves nothing"]),
			...expectEqual("the role column is dimmed without opacity", seen.roleOpacity, "1"),
			...(seen.roleColor !== seen.lineColor ? [] : ["the role column is not dimmed (same colour as the line text)"]),
		],
	},
	{
		// 390px: nothing overflows the page, the long removed line ellipsises its text and the
		// role column stays inside the box (nothing is hidden).
		name: "impact-preview-390",
		route: `${BASE}/components/impact-preview/`,
		viewport: MOBILE,
		measure: async (page, capture) => {
			await page.locator(IMPACT).scrollIntoViewIfNeeded();
			const narrow = await page.evaluate(readImpactNarrow, IMPACT);
			await capture("narrow", IMPACT);
			return { ...narrow };
		},
		failures: (seen) => [
			...expectEqual("the page does not scroll horizontally", Number(seen.pageOverflow) <= 0, true),
			...expectEqual("the box fits the viewport", Number(seen.rootWidth) <= Number(seen.viewport), true),
			...expectEqual("the removed line's text is clipped", seen.textClipped, true),
			...expectEqual("the clipped text ellipsises", seen.textOverflow, "ellipsis"),
			...expectEqual("the role column stays inside the box", seen.roleInside, true),
		],
	},
];

// OtpInput (1.3.0). Every check runs on the OtpInput docs page; the demo sections own the inputs:
// #otp-type (typing, empty), #otp-paste (paste + onComplete counter), #otp-error-input (wrong code).
const OTP_PAGE = `${BASE}/components/otp-input/`;

type OtpRead = {
	value: string | null;
	digits: string[];
	active: number[];
	caretSlot: number;
	color: string | null;
	opacity: string | null;
	caretAnimation: string | null;
	invalid: string | null;
	slotBorder: string | null;
	slotColor: string | null;
	describedText: string | null;
	describedVisible: boolean;
	boxWidth: number;
	boxRight: number;
	pageOverflow: number;
};

/** One OtpInput's state: the input, the drawn slots and the message aria-describedby points at (runs in the page). */
const readOtp = (selector: string): OtpRead => {
	const input = document.querySelector<HTMLInputElement>(selector);
	const box = input?.closest<HTMLElement>(".otp-input-box") ?? null;
	const slots = [...(box?.querySelectorAll<HTMLElement>(".otp-input-slot") ?? [])];
	const style = input ? getComputedStyle(input) : null;
	const caret = box?.querySelector<HTMLElement>(".otp-input-caret") ?? null;
	const describedId = input?.getAttribute("aria-describedby") ?? null;
	const described = describedId === null ? null : document.getElementById(describedId);
	const describedRect = described?.getBoundingClientRect();
	const first = slots.at(0);
	const boxRect = box?.getBoundingClientRect();
	return {
		value: input?.value ?? null,
		digits: slots.map((slot) => slot.textContent),
		active: slots.flatMap((slot, index) => (slot.hasAttribute("data-active") ? [index] : [])),
		caretSlot: slots.findIndex((slot) => slot.contains(caret)),
		color: style?.color ?? null,
		opacity: style?.opacity ?? null,
		caretAnimation: caret ? getComputedStyle(caret).animationName : null,
		invalid: input?.getAttribute("aria-invalid") ?? null,
		slotBorder: first ? getComputedStyle(first).borderTopColor : null,
		slotColor: first ? getComputedStyle(first).color : null,
		describedText: described?.textContent.trim() ?? null,
		describedVisible:
			describedRect !== undefined &&
			describedRect.width > 0 &&
			describedRect.height > 0 &&
			getComputedStyle(described ?? document.body).visibility === "visible",
		boxWidth: boxRect?.width ?? 0,
		boxRight: boxRect?.right ?? 0,
		pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
	};
};

/** Whether elementFromPoint at each slot's centre is the input itself (runs in the page). */
const readOtpHits = (selector: string): boolean[] => {
	const input = document.querySelector<HTMLInputElement>(selector);
	const slots = [...(input?.closest(".otp-input-box")?.querySelectorAll(".otp-input-slot") ?? [])];
	return slots.map((slot) => {
		const rect = slot.getBoundingClientRect();
		return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === input;
	});
};

const otpChecks: Check[] = [
	{
		// 4:A: typing fills slots left to right, the next empty slot is active with the fake caret, and the
		// real input stays opacity 1 with transparent text (iOS won't paste into an opacity: 0 input).
		name: "otp-input-type",
		route: OTP_PAGE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const section = page.locator('.demo-section[data-demo="typing"]');
			await section.scrollIntoViewIfNeeded();
			await page.locator("#otp-type").focus();
			await page.keyboard.type("4829");
			await settle(page);
			await capture("typing", '.demo-section[data-demo="typing"]');
			const typed = await page.evaluate(readOtp, "#otp-type");
			await page.keyboard.type("x");
			await settle(page);
			const afterLetter = await page.evaluate(readOtp, "#otp-type");
			return { typed, afterLetter };
		},
		failures: (seen) => {
			const typed = asRecord(seen.typed);
			return [
				...expectEqual("the input holds the typed digits", typed.value, "4829"),
				...expectEqual("the slots show the digits and two empty slots", typed.digits, ["4", "8", "2", "9", "", ""]),
				...expectEqual("slot 5 is the active slot", typed.active, [4]),
				...expectEqual("the fake caret sits in slot 5", typed.caretSlot, 4),
				...expectEqual("the input text is transparent", typed.color, "rgba(0, 0, 0, 0)"),
				...expectEqual("the input stays opacity 1", typed.opacity, "1"),
				...expectEqual("the caret does not blink under reduced motion", typed.caretAnimation, "none"),
				...expectEqual("a letter is ignored", asRecord(seen.afterLetter).value, "4829"),
			];
		},
	},
	{
		// Paste goes through the component (maxlength would cut "123 456" before sanitising): the spaces
		// are dropped, the code fills in one step and onComplete fires exactly once.
		name: "otp-input-paste",
		route: OTP_PAGE,
		viewport: DESKTOP,
		measure: async (page) => {
			await page
				.context()
				.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(page.url()).origin });
			await page.locator('.demo-section[data-demo="paste"]').scrollIntoViewIfNeeded();
			const before = await page.locator("#otp-paste-count").textContent();
			await page.locator("#otp-paste").focus();
			await page.evaluate(() => navigator.clipboard.writeText("123 456"));
			await page.keyboard.press("ControlOrMeta+V");
			await settle(page);
			return {
				before,
				pasted: await page.evaluate(readOtp, "#otp-paste"),
				count: await page.locator("#otp-paste-count").textContent(),
				readout: await page.locator("#otp-paste-value").textContent(),
			};
		},
		failures: (seen) => {
			const pasted = asRecord(seen.pasted);
			return [
				...expectEqual("onComplete starts at 0 (fixture sanity)", seen.before, "0"),
				...expectEqual("the pasted code is sanitised into the input", pasted.value, "123456"),
				...expectEqual("every slot is filled", pasted.digits, ["1", "2", "3", "4", "5", "6"]),
				...expectEqual("the demo's value readout follows", seen.readout, "123456"),
				...expectEqual("onComplete fired exactly once", seen.count, "1"),
			];
		},
	},
	{
		// Owner decision Q6: the error edge is --error-border (about 1.5:1, decorative), never --error-fg.
		// The error itself is aria-invalid + visible message text reached through aria-describedby.
		name: "otp-input-error",
		route: OTP_PAGE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const section = page.locator('.demo-section[data-demo="error"]');
			await section.scrollIntoViewIfNeeded();
			await settle(page);
			await capture("error", '.demo-section[data-demo="error"]');
			return {
				error: await page.evaluate(readOtp, "#otp-error-input"),
				errorBorder: await probeColor(page, "var(--error-border)"),
				errorFg: await probeColor(page, "var(--error-fg)"),
			};
		},
		failures: (seen) => {
			const error = asRecord(seen.error);
			return [
				...expectEqual("the fixture is a full wrong code", error.digits, ["4", "8", "2", "9", "1", "6"]),
				...expectEqual("the slot edge is --error-border", error.slotBorder, seen.errorBorder),
				...(error.slotBorder === seen.errorFg
					? ["the slot edge was changed to --error-fg (owner Q6 keeps the soft edge)"]
					: []),
				...expectEqual("the digits are --error-fg", error.slotColor, seen.errorFg),
				...expectEqual("the input has aria-invalid", error.invalid, "true"),
				...(typeof error.describedText === "string" && error.describedText !== ""
					? []
					: ["aria-describedby does not resolve to non-empty error text"]),
				...expectEqual("the error text is visible", error.describedVisible, true),
			];
		},
	},
	{
		// The input covers every slot, so a hit test at any slot centre lands on it (and slots never steal focus).
		name: "otp-input-hit",
		route: OTP_PAGE,
		viewport: DESKTOP,
		measure: async (page) => {
			await page.locator('.demo-section[data-demo="typing"]').scrollIntoViewIfNeeded();
			return {
				typing: await page.evaluate(readOtpHits, "#otp-type"),
				error: await page.evaluate(readOtpHits, "#otp-error-input"),
			};
		},
		failures: (seen) => [
			...expectEqual(
				"elementFromPoint at each of the 6 slot centres is the input",
				seen.typing,
				Array<boolean>(6).fill(true),
			),
			...expectEqual("the same in the error state", seen.error, Array<boolean>(6).fill(true)),
		],
	},
	{
		// 390px: the 3·3 box is about 16.6rem wide, inside 17rem, and the page never overflows.
		name: "otp-input-390",
		route: OTP_PAGE,
		viewport: MOBILE,
		measure: async (page) => {
			await page.locator('.demo-section[data-demo="typing"]').scrollIntoViewIfNeeded();
			return { typing: await page.evaluate(readOtp, "#otp-type"), viewport: page.viewportSize()?.width ?? 0 };
		},
		failures: (seen) => {
			const typing = asRecord(seen.typing);
			return [
				...(Number(typing.boxWidth) <= 272 && Number(typing.boxWidth) > 0
					? []
					: [`the box is ${String(typing.boxWidth)}px wide, expected 0 < width ≤ 17rem (272px)`]),
				...(Number(typing.boxRight) <= Number(seen.viewport) ? [] : ["the box runs past the viewport edge"]),
				...(Number(typing.pageOverflow) <= 1
					? []
					: [`the PAGE overflows horizontally by ${String(typing.pageOverflow)}px`]),
			];
		},
	},
];

// --- HoverCard checks (component lab, task 6.5) ---------------------------------
// Triage: a failure in every check = the demo or build (no #hover-card-demo); a failure only in the
// touch checks = the tap-twice interception; hover/keyboard only = the shared hover-panel core.

const HC_ROUTE = `${BASE}/components/hover-card/`;
const HC_DEMO = "#hover-card-demo";
const hcLink = (page: Page, who: string) => page.locator(`#hc-${who} a`);
const hcPanel = (page: Page, who: string) => page.locator(`#hc-${who} .hover-card-panel`);
const hcHash = (page: Page) => page.evaluate(() => window.location.hash);
const hcIsOpen = (page: Page, who: string) => hcPanel(page, who).isVisible();

/** Press Shift (a keydown, so the next focus counts as the keyboard's), then focus the link. */
const hcFocusFromKeyboard = async (page: Page, who: string) => {
	await hcLink(page, who).evaluate((el) => {
		el.blur();
	});
	await page.keyboard.press("Shift");
	await hcLink(page, who).focus();
	await settle(page);
};

const hcTouchCheck = (
	name: string,
	measure: Check["measure"],
	failures: (seen: Record<string, unknown>) => string[],
): Check => ({ name, route: HC_ROUTE, viewport: MOBILE, touch: true, measure, failures });

const hoverCardChecks: Check[] = [
	{
		name: "hover-card-hover",
		route: HC_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const panel = hcPanel(page, "priya");
			await hcLink(page, "priya").scrollIntoViewIfNeeded();
			await hcLink(page, "priya").hover();
			await page.waitForTimeout(200);
			const visibleAt200 = await panel.isVisible();
			await page.waitForTimeout(400);
			const visibleAt600 = await panel.isVisible();
			const box = await panel.boundingBox();
			if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
			await page.waitForTimeout(500);
			const staysWhileOverCard = await panel.isVisible();
			await capture("open", HC_DEMO);
			await page.mouse.move(2, 2);
			await page.waitForTimeout(450);
			const visibleAfterLeave = await panel.isVisible();
			return { visibleAt200, visibleAt600, hadBox: box !== null, staysWhileOverCard, visibleAfterLeave };
		},
		failures: (seen) => [
			...expectEqual("hidden at 200ms (openDelay is 500)", seen.visibleAt200, false),
			...expectEqual("visible after 600ms", seen.visibleAt600, true),
			...expectEqual("the card has a box to move into", seen.hadBox, true),
			...expectEqual("the card stays while the pointer is over it (hoverable)", seen.staysWhileOverCard, true),
			...expectEqual("gone 450ms after leaving trigger and card", seen.visibleAfterLeave, false),
		],
	},
	{
		name: "hover-card-keyboard",
		route: HC_ROUTE,
		viewport: DESKTOP,
		measure: async (page) => {
			await hcLink(page, "priya").focus();
			await page.keyboard.press("Shift+Tab");
			await settle(page);
			const closedAfterBlur = !(await hcIsOpen(page, "priya"));
			await page.keyboard.press("Tab");
			await settle(page);
			const openedWithoutDelay = await hcIsOpen(page, "priya");
			const openedBy = await page.locator("#hc-priya").getAttribute("data-opened-by");
			await page.keyboard.press("Escape");
			await settle(page);
			return { closedAfterBlur, openedWithoutDelay, openedBy, closedAfterEscape: !(await hcIsOpen(page, "priya")) };
		},
		failures: (seen) => [
			...expectEqual("blur closed the card", seen.closedAfterBlur, true),
			...expectEqual("Tab opened it with no delay (settled within ~32ms)", seen.openedWithoutDelay, true),
			...expectEqual("data-opened-by", seen.openedBy, "focus"),
			...expectEqual("Escape closed it", seen.closedAfterEscape, true),
		],
	},
	{
		name: "hover-card-in-modal",
		route: HC_ROUTE,
		viewport: DESKTOP,
		measure: async (page) => {
			await page.locator("#hover-card-modal-demo").getByRole("button", { name: "open mention modal" }).click();
			await page.locator("dialog[open]").waitFor({ state: "visible" });
			await hcFocusFromKeyboard(page, "modal");
			const openBefore = await hcIsOpen(page, "modal");
			await page.keyboard.press("Escape");
			await settle(page);
			const cardAfterFirst = await hcIsOpen(page, "modal");
			const dialogAfterFirst = (await page.locator("dialog[open]").count()) > 0;
			await page.keyboard.press("Escape");
			await settle(page);
			return {
				openBefore,
				cardAfterFirst,
				dialogAfterFirst,
				dialogAfterSecond: (await page.locator("dialog[open]").count()) > 0,
			};
		},
		failures: (seen) => [
			...expectEqual("keyboard focus opened the card inside the modal", seen.openBefore, true),
			...expectEqual("the first Escape closed the card", seen.cardAfterFirst, false),
			...expectEqual("the first Escape kept the modal open", seen.dialogAfterFirst, true),
			...expectEqual("the second Escape closed the modal", seen.dialogAfterSecond, false),
		],
	},
	{
		// The card is a top-layer popover: a transformed, overflow-hidden ancestor must not clip or offset it.
		name: "hover-card-transform",
		route: HC_ROUTE,
		viewport: DESKTOP,
		measure: async (page) => {
			await page.locator("#hover-card-transform-demo").scrollIntoViewIfNeeded();
			await hcFocusFromKeyboard(page, "transform");
			await hcPanel(page, "transform").waitFor({ state: "visible" });
			await settle(page);
			return page.evaluate(() => {
				const panel = document.querySelector<HTMLElement>("#hc-transform .hover-card-panel");
				const wrapper = document.querySelector<HTMLElement>("#hc-transform");
				const box = document.querySelector<HTMLElement>("#hover-card-transform-demo > div");
				if (!panel || !wrapper || !box) return { found: false };
				const card = panel.getBoundingClientRect();
				const anchor = wrapper.getBoundingClientRect();
				const hit = document.elementFromPoint(card.left + card.width / 2, card.top + card.height / 2);
				return {
					found: true,
					topLayer: panel.matches(":popover-open"),
					startAligned: Math.abs(card.left - anchor.left) <= 1,
					below: card.top >= anchor.bottom,
					hitsItself: hit !== null && panel.contains(hit),
					escapesBox: card.bottom > box.getBoundingClientRect().bottom,
				};
			});
		},
		failures: (seen) => [
			...expectEqual("the card is open", seen.found, true),
			...expectEqual("the card is in the top layer (:popover-open)", seen.topLayer, true),
			...expectEqual("the card's start edge sits on the trigger's start edge", seen.startAligned, true),
			...expectEqual("the card sits below the trigger", seen.below, true),
			...expectEqual("the card's centre hit-tests to itself (not clipped)", seen.hitsItself, true),
			...expectEqual("the card extends past the overflow-hidden ancestor", seen.escapesBox, true),
		],
	},
	hcTouchCheck(
		"hover-card-touch-first-tap",
		async (page, capture) => {
			await hcLink(page, "priya").tap();
			await hcPanel(page, "priya").waitFor({ state: "visible" });
			await capture("tapped", HC_DEMO);
			return {
				hash: await hcHash(page),
				openedBy: await page.locator("#hc-priya").getAttribute("data-opened-by"),
			};
		},
		(seen) => [
			...expectEqual("the first tap did not navigate", seen.hash, ""),
			...expectEqual("data-opened-by", seen.openedBy, "tap"),
		],
	),
	hcTouchCheck(
		"hover-card-touch-second-tap",
		async (page) => {
			await hcLink(page, "priya").tap();
			await hcPanel(page, "priya").waitFor({ state: "visible" });
			await hcLink(page, "priya").tap();
			await settle(page);
			return { hash: await hcHash(page), open: await hcIsOpen(page, "priya") };
		},
		(seen) => [
			...expectEqual("the second tap followed the link", seen.hash, "#hc-target-priya"),
			...expectEqual("the card closed", seen.open, false),
		],
	),
	hcTouchCheck(
		"hover-card-touch-outside",
		async (page) => {
			await hcLink(page, "priya").tap();
			await hcPanel(page, "priya").waitFor({ state: "visible" });
			await page.locator(`${HC_DEMO} h4`).tap();
			await settle(page);
			return { hash: await hcHash(page), open: await hcIsOpen(page, "priya") };
		},
		(seen) => [
			...expectEqual("an outside tap closed the card", seen.open, false),
			...expectEqual("an outside tap did not navigate", seen.hash, ""),
		],
	),
	hcTouchCheck(
		"hover-card-touch-on-card",
		async (page) => {
			await hcLink(page, "priya").tap();
			await hcPanel(page, "priya").waitFor({ state: "visible" });
			await hcPanel(page, "priya").tap();
			await settle(page);
			return { hash: await hcHash(page), open: await hcIsOpen(page, "priya") };
		},
		(seen) => [
			...expectEqual("a tap on the card kept it open", seen.open, true),
			...expectEqual("a tap on the card did not navigate", seen.hash, ""),
		],
	),
	hcTouchCheck(
		"hover-card-touch-switch",
		async (page, capture) => {
			await hcLink(page, "priya").tap();
			await hcPanel(page, "priya").waitFor({ state: "visible" });
			await hcLink(page, "jonas").tap();
			await hcPanel(page, "jonas").waitFor({ state: "visible" });
			await settle(page);
			await capture("switched", HC_DEMO);
			return {
				hash: await hcHash(page),
				priyaOpen: await hcIsOpen(page, "priya"),
				jonasOpen: await hcIsOpen(page, "jonas"),
			};
		},
		(seen) => [
			...expectEqual("tapping another mention closed the first card", seen.priyaOpen, false),
			...expectEqual("the second mention's card is open", seen.jonasOpen, true),
			...expectEqual("neither tap navigated", seen.hash, ""),
		],
	),
	hcTouchCheck(
		"hover-card-touch-aria",
		async (page) => {
			await hcLink(page, "priya").tap();
			await hcPanel(page, "priya").waitFor({ state: "visible" });
			return page.evaluate(() => {
				const link = document.querySelector("#hc-priya a");
				const panel = document.querySelector("#hc-priya .hover-card-panel");
				return {
					expanded: link?.getAttribute("aria-expanded") ?? null,
					haspopup: link?.getAttribute("aria-haspopup") ?? null,
					describedByPanel:
						panel !== null && (link?.getAttribute("aria-describedby") ?? "").split(" ").includes(panel.id),
					role: panel?.getAttribute("role") ?? null,
				};
			});
		},
		(seen) => [
			...expectEqual("no aria-expanded on the trigger", seen.expanded, null),
			...expectEqual("no aria-haspopup on the trigger", seen.haspopup, null),
			...expectEqual("aria-describedby names the panel", seen.describedByPanel, true),
			...expectEqual("the panel is role=tooltip", seen.role, "tooltip"),
		],
	),
	{
		// Tooltip keeps its 1.0 touch behaviour (the browser's emulated hover opens it); only HoverCard taps twice.
		name: "tooltip-touch-unchanged",
		route: `${BASE}/components/tooltip/`,
		viewport: MOBILE,
		touch: true,
		measure: async (page) => {
			await page.getByRole("button", { name: "top", exact: true }).tap();
			const tooltip = page.getByRole("tooltip", { name: "Copies the run id" });
			await tooltip.waitFor({ state: "visible", timeout: 3000 });
			return { open: await tooltip.isVisible() };
		},
		failures: (seen) => expectEqual("a tap opened the tooltip", seen.open, true),
	},
	{
		// Guard: with a mouse, one click follows the link; nothing is intercepted.
		name: "hover-card-mouse-click",
		route: HC_ROUTE,
		viewport: DESKTOP,
		measure: async (page) => {
			await hcLink(page, "priya").click();
			await settle(page);
			return { hash: await hcHash(page) };
		},
		failures: (seen) => expectEqual("one click navigated at once", seen.hash, "#hc-target-priya"),
	},
	{
		// Guard: Tab opens the card, and Enter on the focused link navigates on the first press.
		name: "hover-card-keyboard-enter",
		route: HC_ROUTE,
		viewport: DESKTOP,
		measure: async (page) => {
			await hcLink(page, "priya").focus();
			await page.keyboard.press("Shift+Tab");
			await page.keyboard.press("Tab");
			await settle(page);
			const openBefore = await hcIsOpen(page, "priya");
			await page.keyboard.press("Enter");
			await settle(page);
			return { openBefore, hash: await hcHash(page) };
		},
		failures: (seen) => [
			...expectEqual("Tab opened the card", seen.openBefore, true),
			...expectEqual("the first Enter navigated", seen.hash, "#hc-target-priya"),
		],
	},
];

// --- LogViewer selection, Waterfall follow-focus, DiffView lineNumbers, JsonTree wrap ---------

const LOG_SELECT = "#log-viewer-select-demo";

type LineSelectRead = {
	focused: string | null;
	pressed: string[];
	following: boolean;
	stops: number;
	viewportTabIndex: number | null;
	outline: string | null;
	offset: string | null;
	focusedInView: boolean;
};

/** Selection, focus and follow state of the selectable LogViewer demo (runs in the page). */
const readLineSelect = (scope: string): LineSelectRead => {
	const viewport = document.querySelector<HTMLElement>(`${scope} .log-viewer-viewport`);
	const buttons = [...document.querySelectorAll<HTMLElement>(`${scope} .log-viewer-select`)];
	const active = buttons.find((el) => el === document.activeElement);
	const rect = active?.getBoundingClientRect();
	const box = viewport?.getBoundingClientRect();
	return {
		focused: active?.closest("li")?.getAttribute("data-log-id") ?? null,
		pressed: buttons
			.filter((el) => el.getAttribute("aria-pressed") === "true")
			.map((el) => el.closest("li")?.getAttribute("data-log-id") ?? ""),
		following: viewport?.closest(".log-viewer")?.hasAttribute("data-following") ?? false,
		stops: buttons.filter((el) => el.tabIndex === 0).length,
		viewportTabIndex: viewport?.tabIndex ?? null,
		outline: active ? getComputedStyle(active).outlineStyle : null,
		offset: active ? getComputedStyle(active).outlineOffset : null,
		focusedInView: rect !== undefined && box !== undefined && rect.top >= box.top && rect.bottom <= box.bottom + 1,
	};
};

/** Clicks the demo button with this text without moving focus to it (runs in the page). */
const clickWithoutFocus = (input: { scope: string; text: string }): void => {
	[...document.querySelectorAll<HTMLButtonElement>(`${input.scope} button`)]
		.find((button) => button.textContent.trim() === input.text)
		?.click();
};

type WrapRead = { pageOverflow: number; treeOverflow: number; clipped: number; tall: number; covered: number };

/** Horizontal overflow and clipping of the wrapping JsonTree demo (runs in the page). */
const readWrap = (scope: string): WrapRead => {
	const tree = document.querySelector<HTMLElement>(`${scope} .json-tree`);
	const texts = [...document.querySelectorAll<HTMLElement>(`${scope} .json-tree-value, ${scope} .json-tree-key`)];
	const covered = [...document.querySelectorAll<HTMLElement>(`${scope} .tree-line`)].filter((line) => {
		const actions = line.querySelector(".tree-actions");
		const value = line.querySelector(".json-tree-value");
		return (
			actions !== null &&
			value !== null &&
			value.getBoundingClientRect().right > actions.getBoundingClientRect().left + 1
		);
	});
	return {
		pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
		treeOverflow: tree ? tree.scrollWidth - tree.clientWidth : -1,
		clipped: texts.filter((el) => el.scrollWidth > el.clientWidth + 1).length,
		tall: texts.filter((el) => el.getBoundingClientRect().height > 30).length,
		covered: covered.length,
	};
};

const pressAndSettle = async (page: Page, key: string) => {
	await page.keyboard.press(key);
	await settle(page);
};

const additiveChecks: Check[] = [
	{
		// Mouse selection, text selection, the single tab stop, the ring and follow release.
		name: "log-viewer-selection",
		route: `${BASE}/components/log-viewer/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(LOG_SELECT).scrollIntoViewIfNeeded();
			await settle(page);
			const rest = await page.evaluate(readLineSelect, LOG_SELECT);
			await page.locator(`${LOG_SELECT} li[data-log-id="log-38"] .log-viewer-select`).click();
			await settle(page);
			const clicked = await page.evaluate(readLineSelect, LOG_SELECT);
			await capture("selected", LOG_SELECT);
			const message = await page.locator(`${LOG_SELECT} li[data-log-id="log-37"] .log-viewer-msg`).boundingBox();
			const y = (message?.y ?? 0) + (message?.height ?? 0) / 2;
			await page.mouse.move((message?.x ?? 0) + 2, y);
			await page.mouse.down();
			await page.mouse.move((message?.x ?? 0) + 90, y, { steps: 6 });
			await page.mouse.up();
			await settle(page);
			const dragged = await page.evaluate(readLineSelect, LOG_SELECT);
			const copied = await page.evaluate(() => window.getSelection()?.toString() ?? "");
			await page.evaluate(() => window.getSelection()?.removeAllRanges());
			await page.evaluate(
				(selector) => document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }),
				`${LOG_SELECT} li[data-log-id="log-39"] .log-viewer-select`,
			);
			await pressAndSettle(page, "ArrowUp");
			const up = await page.evaluate(readLineSelect, LOG_SELECT);
			await capture("focused", LOG_SELECT);
			await page.evaluate(clickWithoutFocus, { scope: LOG_SELECT, text: "append 20 lines" });
			await settle(page);
			const appended = await page.evaluate(readLineSelect, LOG_SELECT);
			await pressAndSettle(page, "Home");
			const home = await page.evaluate(readLineSelect, LOG_SELECT);
			await pressAndSettle(page, "End");
			const end = await page.evaluate(readLineSelect, LOG_SELECT);
			await pressAndSettle(page, "Space");
			const spaced = await page.evaluate(readLineSelect, LOG_SELECT);
			return { rest, clicked, dragged, copied, up, appended, home, end, spaced };
		},
		failures: (seen) => {
			const at = (key: string): LineSelectRead => seen[key] as LineSelectRead;
			return [
				...expectEqual(
					"one tab stop, viewport out of the tab order",
					[at("rest").stops, at("rest").viewportTabIndex],
					[1, -1],
				),
				...expectEqual("a click selects", at("clicked").pressed, ["log-38"]),
				...expectEqual("selecting releases follow", at("clicked").following, false),
				...expectEqual("a text drag keeps the selection", at("dragged").pressed, ["log-38"]),
				...(typeof seen.copied === "string" && seen.copied.length > 3 ? [] : ["dragging selected no text"]),
				...expectEqual(
					"ArrowUp focuses the line above and releases follow",
					[at("up").focused, at("up").following],
					["log-38", false],
				),
				...expectEqual("the focused line has an inset ring", [at("up").outline, at("up").offset], ["solid", "-2px"]),
				...expectEqual("appending leaves focus on the line", at("appended").focused, "log-38"),
				...expectEqual(
					"Home reaches the first line in view",
					[at("home").focused, at("home").focusedInView],
					["log-0", true],
				),
				...expectEqual("End follows again", [at("end").focused, at("end").following], ["log-59", true]),
				...expectEqual("Space selects", at("spaced").pressed, ["log-59"]),
			];
		},
	},
	{
		name: "waterfall-follow-focus",
		route: `${BASE}/components/waterfall/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const scope = "#waterfall-follow-demo";
			await page.locator(scope).scrollIntoViewIfNeeded();
			await page.evaluate(() =>
				document.querySelector<HTMLElement>('#waterfall-follow-demo tr[data-waterfall-id="root"]')?.focus(),
			);
			await pressAndSettle(page, "ArrowDown");
			await pressAndSettle(page, "End");
			const hint = await page.locator(`${scope} > .demo-hint`).last().textContent();
			const header = await page.locator(`${scope} .waterfall-rh-head`).textContent();
			await capture("selected", scope);
			return { hint, header };
		},
		failures: (seen) => [
			...expectEqual("End selected the last row", seen.hint, "step: pulse"),
			...expectEqual("the label column is headed Step", seen.header, "Step"),
		],
	},
	{
		name: "diff-view-unnumbered-390",
		route: `${BASE}/components/diff-view/`,
		viewport: MOBILE,
		measure: async (page, capture) => {
			const scope = "#diff-view-unnumbered-demo";
			await page.locator(scope).scrollIntoViewIfNeeded();
			await settle(page);
			await capture("unnumbered", scope);
			return {
				numbers: await page.locator(`${scope} .diff-no`).count(),
				prefixes: await page.locator(`${scope} .diff-mark .sr-only`).count(),
				overflow: await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
			};
		},
		failures: (seen) => [
			...expectEqual("no number cells", seen.numbers, 0),
			...(typeof seen.prefixes === "number" && seen.prefixes > 0 ? [] : ["no prefixes in the mark cells"]),
			...expectEqual("the page does not scroll sideways", seen.overflow, 0),
		],
	},
	{
		name: "json-tree-wrap-390",
		route: `${BASE}/components/json-tree/`,
		viewport: MOBILE,
		measure: async (page, capture) => {
			const scope = "#json-tree-wrap-demo";
			await page.locator(scope).scrollIntoViewIfNeeded();
			await settle(page);
			const wrap = await page.evaluate(readWrap, scope);
			await page.evaluate(() => document.querySelector<HTMLElement>('#json-tree-wrap-demo [data-tree-id=""]')?.focus());
			await pressAndSettle(page, "ArrowDown");
			const focused = await page.evaluate(() => document.activeElement?.getAttribute("data-tree-id"));
			await capture("focused", scope);
			return { wrap, focused };
		},
		failures: (seen) => {
			const wrap = seen.wrap as WrapRead;
			return [
				...expectEqual("the page does not scroll sideways", wrap.pageOverflow, 0),
				...expectEqual("the tree does not scroll sideways", wrap.treeOverflow, 0),
				...expectEqual("no key or value is cut off", wrap.clipped, 0),
				...(wrap.tall > 0 ? [] : ["nothing wrapped onto a second line"]),
				...expectEqual("the copy buttons cover no value", wrap.covered, 0),
				...expectEqual("ArrowDown moves to the next row", seen.focused, "/content_hash"),
			];
		},
	},
];

const CHECKS: Check[] = [
	...additiveChecks,
	{
		// Starlight's chrome relies on its own reset winning over the library reset (critic pass 2 regression).
		// The docs kit shows the word "Menu" in place of Starlight's icons (open state =
		// sl-sidebar-pane:popover-open).
		name: "header-390",
		route: `${BASE}/components/button/`,
		viewport: MOBILE,
		measure: (page) =>
			page.evaluate(() => {
				const menuIcons = [...document.querySelectorAll(".sl-menu-button svg")].filter(
					(el) => getComputedStyle(el).display !== "none",
				).length;
				const word = document.querySelector<HTMLElement>(".sl-menu-button")?.innerText.trim() ?? null;
				const search = document.querySelector("site-search button svg");
				return { menuIcons, word, searchIcon: search ? getComputedStyle(search).width : null };
			}),
		failures: (seen) => [
			...expectEqual("visible menu icons", seen.menuIcons, 0),
			...expectEqual("menu button's words", seen.word, "Menu"),
			...expectEqual("search icon width", seen.searchIcon, "20px"),
		],
	},
	{
		// Starlight 0.43's mobile sidebar: the toggle is a plain .sl-menu-button and the open
		// state is the sidebar pane's popover. The check's own shot shows the open menu.
		name: "mobile-menu-390",
		route: `${BASE}/components/button/`,
		viewport: MOBILE,
		measure: async (page, capture) => {
			await page.locator(".sl-menu-button").click();
			await page.locator("sl-sidebar-pane").waitFor({ state: "visible" });
			await settle(page);
			await capture("open", "sl-sidebar-pane");
			return page.evaluate(() => {
				const pane = document.querySelector("sl-sidebar-pane");
				if (!pane) return { found: false, open: false, visible: false };
				const box = pane.getBoundingClientRect();
				return {
					found: true,
					open: pane.matches(":popover-open"),
					visible: getComputedStyle(pane).visibility !== "hidden" && box.width > 0 && box.height > 0,
				};
			});
		},
		failures: (seen) => [
			...expectEqual("the sidebar pane exists", seen.found, true),
			...expectEqual("the pane matches(:popover-open)", seen.open, true),
			...expectEqual("the open pane paints", seen.visible, true),
		],
	},
	{
		name: "button",
		route: `${BASE}/components/button/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const [primaryWeight, secondaryWeight] = [".demo-preview .btn-primary", ".demo-preview .btn-secondary"].map(
					(selector) => {
						const el = document.querySelector(selector);
						return el ? getComputedStyle(el).fontWeight : null;
					},
				);
				const [smText, mdText, lgText, smIcon, mdIcon, lgIcon] = [
					".demo-preview .btn-primary.btn-sm:not(.btn-icon)",
					".demo-preview .btn-primary:not(.btn-sm, .btn-lg, .btn-icon)",
					".demo-preview .btn-primary.btn-lg:not(.btn-icon)",
					'.demo-preview button[aria-label="small"]',
					'.demo-preview button[aria-label="medium"]',
					'.demo-preview button[aria-label="large"]',
				].map((selector) => {
					const el = document.querySelector(selector);
					return el ? Math.round(el.getBoundingClientRect().height) : null;
				});
				return {
					primaryWeight,
					secondaryWeight,
					text: [smText, mdText, lgText],
					icon: [smIcon, mdIcon, lgIcon],
				};
			}),
		failures: (seen) => [
			...expectEqual("primary weight", seen.primaryWeight, "600"),
			...expectEqual("secondary weight", seen.secondaryWeight, "500"),
			...expectEqual("text button heights sm/md/lg", seen.text, [30, 32, 38]),
			...expectEqual("icon button heights sm/md/lg", seen.icon, [30, 32, 38]),
		],
	},
	{
		name: "breadcrumb",
		route: `${BASE}/components/breadcrumb/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const current = document.querySelector(".demo-preview [aria-current='page']");
				const list = current?.closest("ol");
				return {
					underline: current ? getComputedStyle(current).textDecorationLine : null,
					listStyle: list ? getComputedStyle(list).listStyleType : null,
					indent: list ? getComputedStyle(list).paddingLeft : null,
				};
			}),
		failures: (seen) => [
			...expectEqual("current item underline", seen.underline, "none"),
			...expectEqual("list style", seen.listStyle, "none"),
			...expectEqual("list indent", seen.indent, "0px"),
		],
	},
	{
		name: "pagination",
		route: `${BASE}/components/pagination/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const items = [...document.querySelectorAll(".demo-preview li")];
				const current = document.querySelector(".demo-preview [aria-current='page']");
				return {
					bullets: [...new Set(items.map((li) => getComputedStyle(li).listStyleType))],
					underline: current ? getComputedStyle(current).textDecorationLine : null,
				};
			}),
		failures: (seen) => [
			...expectEqual("item list style", seen.bullets, ["none"]),
			...expectEqual("current page underline", seen.underline, "none"),
		],
	},
	{
		name: "segmented-control",
		route: `${BASE}/components/segmented-control/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const control = document.querySelector(".demo-preview .segmented");
				const link = document.querySelector(".demo-preview nav.segmented [aria-current='page']");
				return {
					width: control ? Math.round(control.getBoundingClientRect().width) : null,
					parentWidth: control?.parentElement ? Math.round(control.parentElement.getBoundingClientRect().width) : null,
					linkUnderline: link ? getComputedStyle(link).textDecorationLine : null,
				};
			}),
		failures: (seen) => [
			...expectEqual("radiogroup width (shrink-wrapped)", seen.width, 184),
			...expectEqual("links-mode current underline", seen.linkUnderline, "none"),
		],
	},
	{
		name: "data-table",
		route: `${BASE}/components/data-table/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const tables = [...document.querySelectorAll(".demo-preview .data-table-table")];
				const stackedRows = [...(tables.at(1)?.querySelectorAll("tbody tr") ?? [])];
				const first = stackedRows.at(0)?.getBoundingClientRect();
				const second = stackedRows.at(1)?.getBoundingClientRect();
				return {
					mainDisplay: tables.at(0) ? getComputedStyle(tables[0]).display : null,
					stackedDisplay: tables.at(1) ? getComputedStyle(tables[1]).display : null,
					stackedGap: first && second ? Math.round(second.top - first.bottom) : null,
				};
			}),
		failures: (seen) => [
			...expectEqual("main demo renders a table", seen.mainDisplay, "table"),
			...expectEqual("narrow demo stacks", seen.stackedDisplay, "block"),
			...expectEqual("stacked row gap", seen.stackedGap, 8),
		],
	},
	{
		name: "card",
		route: `${BASE}/components/card/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const header = document.querySelector(".demo-preview .card-header");
				const title = header?.querySelector(".card-title")?.getBoundingClientRect();
				const description = header?.querySelector(".card-description")?.getBoundingClientRect();
				return {
					direction: header ? getComputedStyle(header).flexDirection : null,
					descriptionBelowTitle: title && description ? description.top >= title.bottom - 0.5 : null,
				};
			}),
		failures: (seen) => [
			...expectEqual("card header direction", seen.direction, "column"),
			...expectEqual("description below title", seen.descriptionBelowTitle, true),
		],
	},
	{
		name: "checkbox",
		route: `${BASE}/components/checkbox/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const box = document.querySelector(".demo-preview .checkbox-input:not(:checked) + .checkbox-box");
				const probe = document.createElement("span");
				probe.style.color = "var(--fg-faint)";
				document.body.append(probe);
				const faint = getComputedStyle(probe).color;
				probe.remove();
				return { border: box ? getComputedStyle(box).borderTopColor : null, faint };
			}),
		failures: (seen) => expectEqual("unchecked box border is --fg-faint", seen.border, seen.faint),
	},
	{
		// .modal is a <dialog>; without `color: var(--fg)` its text is the browser default black (unreadable in dark).
		name: "modal-text-colour",
		route: `${BASE}/components/modal/`,
		viewport: DESKTOP,
		prepare: openBasicModal,
		measure: (page) =>
			page.evaluate(() => {
				const body = document.querySelector(".modal .modal-body");
				const probe = document.createElement("span");
				probe.style.color = "var(--fg)";
				document.body.append(probe);
				const fg = getComputedStyle(probe).color;
				probe.remove();
				return { body: body ? getComputedStyle(body).color : null, fg };
			}),
		failures: (seen) => expectEqual("modal body colour is --fg", seen.body, seen.fg),
	},
	{
		name: "card-outline-border",
		route: `${BASE}/components/card/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const card = document.querySelector(".demo-preview .card-outline:not(.card-interactive)");
				const probe = document.createElement("span");
				probe.style.color = "var(--border-card)";
				document.body.append(probe);
				const borderCard = getComputedStyle(probe).color;
				probe.remove();
				return { border: card ? getComputedStyle(card).borderTopColor : null, borderCard };
			}),
		failures: (seen) => expectEqual("outline card border is --border-card", seen.border, seen.borderCard),
	},
	{
		// The hidden data table must not grow the page: a <table>'s height is only a minimum, so it lives in a clipped wrapper.
		name: "mini-chart-long-series",
		route: `${BASE}/components/mini-chart/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const rows = document.querySelectorAll('[data-demo="long-series"] .mini-chart-table tbody tr').length;
				const last = document.querySelector("footer");
				const bottom = last ? last.getBoundingClientRect().bottom + window.scrollY : 0;
				return { rows, scrollHeight: document.documentElement.scrollHeight, bottom };
			}),
		failures: (seen) => {
			const rows = Number(seen.rows);
			const gap = Number(seen.scrollHeight) - Number(seen.bottom);
			return [
				...(rows >= 168 ? [] : [`expected the 168-point demo's data table, saw ${String(rows)} rows`]),
				...(Number(seen.bottom) > 0 && gap <= 200
					? []
					: [`page is ${String(gap)}px taller than its last element (hidden table leaking into layout)`]),
			];
		},
	},
	{
		name: "spinner",
		route: `${BASE}/components/spinner/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => ({
				// offset sizes are the layout box; getBoundingClientRect would include the spin rotation
				shapes: [...document.querySelectorAll<HTMLElement>(".demo-preview .spinner")].map(
					(el) => `${String(el.offsetWidth)}x${String(el.offsetHeight)}`,
				),
			})),
		failures: (seen) =>
			expectEqual("spinner boxes (sizes row, then two inline)", seen.shapes, [
				"12x12",
				"16x16",
				"24x24",
				"12x12",
				"12x12",
			]),
	},
	{
		// Astro's Solid renderer wraps slotted children in <astro-static-slot>/<astro-slot>, and a static
		// docs build strips the static wrapper again, so the fixture is injected here: the exact markup,
		// measured against the built CSS. The kv row rules must reach through both wrappers.
		name: "key-value-astro-slot",
		route: `${BASE}/components/key-value/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const probe = document.createElement("span");
				probe.style.paddingRight = "var(--space-lg)";
				document.body.append(probe);
				const spaceLg = getComputedStyle(probe).paddingRight;
				probe.remove();
				const host = document.createElement("div");
				host.className = "demo-container";
				host.innerHTML = ["astro-static-slot", "astro-slot"]
					.map(
						(tag) =>
							`<dl class="kv" data-wrapper="${tag}"><${tag}><dt>commit</dt><dd class="kv-mono">3f2c9ab</dd>` +
							`<dt>started</dt><dd>2 minutes ago</dd></${tag}></dl>`,
					)
					.join("");
				document.querySelector(".sl-markdown-content")?.append(host);
				const lists = [...host.querySelectorAll<HTMLElement>("dl.kv")];
				return {
					spaceLg,
					lists: lists.map((dl) => {
						const dt = dl.querySelector("dt");
						const dd = dl.querySelector("dd");
						const lastDd = [...dl.querySelectorAll("dd")].at(-1);
						return {
							wrapper: dl.dataset.wrapper ?? null,
							wrapperDisplay: dl.firstElementChild ? getComputedStyle(dl.firstElementChild).display : null,
							sameRow:
								dt && dd
									? Math.round(dt.getBoundingClientRect().top) === Math.round(dd.getBoundingClientRect().top)
									: null,
							labelPadRight: dt ? getComputedStyle(dt).paddingRight : null,
							rowBorder: dt ? getComputedStyle(dt).borderBottomStyle : null,
							lastBorder: lastDd ? getComputedStyle(lastDd).borderBottomStyle : null,
						};
					}),
				};
			}),
		failures: (seen) => {
			const lists = Array.isArray(seen.lists) ? seen.lists : [];
			const expected = (wrapper: string) => ({
				wrapper,
				wrapperDisplay: "contents",
				sameRow: true,
				labelPadRight: seen.spaceLg,
				rowBorder: "solid",
				lastBorder: "none",
			});
			return expectEqual("wrapped kv rows", lists, [expected("astro-static-slot"), expected("astro-slot")]);
		},
	},
	{
		name: "stat-strip",
		route: `${BASE}/components/stat-strip/`,
		viewport: DESKTOP,
		measure: measureStatStrips,
		failures: (seen) => [
			...expectEqual("cells per row (4 in 4 cols; 6 in 3; 3 in 3; 5 in 4)", seen.rows, [[4], [3, 3], [3], [4, 1]]),
			...expectEqual("hairline between cells", seen.hairline, "1px"),
			...noEmptyCells(seen),
		],
	},
	{
		name: "stat-strip-390",
		route: `${BASE}/components/stat-strip/`,
		viewport: MOBILE,
		measure: measureStatStrips,
		failures: (seen) => [
			...expectEqual("cells per row on mobile (at most 2)", seen.rows, [
				[2, 2],
				[2, 2, 2],
				[2, 1],
				[2, 2, 1],
			]),
			...noEmptyCells(seen),
		],
	},
	{
		// .tree-content needs min-width: 0, or a long row pushes past the screen instead of truncating.
		name: "tree-long-rows-390",
		route: `${BASE}/components/tree/`,
		viewport: MOBILE,
		measure: (page) =>
			page.evaluate(() => {
				const rows = [...document.querySelectorAll<HTMLElement>('[data-demo="long-rows"] .tree-node')];
				return {
					rows: rows.length,
					overflowing: rows.filter((row) => row.scrollWidth > row.clientWidth + 1).length,
					truncated: rows.filter((row) => {
						const text = row.querySelector<HTMLElement>(".tree-label, .tree-content > .truncate");
						return text !== null && text.scrollWidth > text.clientWidth;
					}).length,
					actionsInside: rows.every((row) => {
						const actions = row.querySelector(".tree-actions");
						return actions === null || actions.getBoundingClientRect().right <= row.getBoundingClientRect().right + 0.5;
					}),
				};
			}),
		failures: (seen) => [
			...expectEqual("long rows in the demo", seen.rows, 3),
			...expectEqual("rows wider than the screen", seen.overflowing, 0),
			...expectEqual("rows that truncate with an ellipsis", seen.truncated, 3),
			...expectEqual("actions stay inside the row", seen.actionsInside, true),
		],
	},
	{
		name: "page-header-actions-center",
		route: `${BASE}/components/page-header/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const headers = [...document.querySelectorAll(".demo-preview .page-header")];
				const [defaultHeader, centred] = [headers.at(0), headers.at(1)];
				// page.evaluate runs in the browser, so the centre maths stays inline.
				const [title, actions, description, defaultActions] = [
					centred?.querySelector(".page-header-title"),
					centred?.querySelector(".page-header-actions"),
					defaultHeader?.querySelector(".page-header-description"),
					defaultHeader?.querySelector(".page-header-actions"),
				].map((el) => {
					const box = el?.getBoundingClientRect();
					return box ? box.top + box.height / 2 : null;
				});
				return {
					centreOffset: title !== null && actions !== null ? Math.round(Math.abs(title - actions)) : null,
					defaultBelowTitleRow:
						description !== null && defaultActions !== null ? Math.abs(description - defaultActions) < 12 : null,
				};
			}),
		failures: (seen) => [
			...expectEqual("center: actions centred on the title row (px off)", seen.centreOffset, 0),
			...expectEqual("default: actions on the bottom line, beside the description", seen.defaultBelowTitleRow, true),
		],
	},
	{
		// Browsers ignore a `value` attribute on <textarea>/<select>, and Solid skips property writes
		// while hydrating: the bound value must show in the served HTML (parsed by the browser, before
		// any JS) AND in the hydrated island.
		name: "form-values",
		route: `${BASE}/components/input/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(async () => {
				const served = new DOMParser().parseFromString(await (await fetch(location.href)).text(), "text/html");
				const [inServed, inPage] = [served, document].map((root) => {
					const textarea = root.querySelector<HTMLTextAreaElement>('.demo-preview textarea[data-demo="bound"]');
					const select = root.querySelector<HTMLSelectElement>('.demo-preview select[data-demo="bound"]');
					return { textarea: textarea?.value ?? null, select: select?.value ?? null };
				});
				return { served: inServed, hydrated: inPage };
			}),
		failures: (seen) => {
			const expected = { textarea: "Ship the release notes.\nThen tag v0.2.4.", select: "2" };
			return [
				...expectEqual("served HTML values", seen.served, expected),
				...expectEqual("hydrated values", seen.hydrated, expected),
			];
		},
	},
	{
		// The 20-tab demo must overflow inside the viewport (hidden tabs + fade edges), never widen
		// the page, and must not scroll the window on load (Tabs never calls scrollIntoView).
		name: "tabs-overflow-390",
		route: `${BASE}/components/tabs/`,
		viewport: MOBILE,
		measure: (page) =>
			page.evaluate(() => {
				const list = document.querySelector("#tabs-overflow-demo .tab-list");
				return {
					scrollWidth: document.documentElement.scrollWidth,
					overflow: list ? list.hasAttribute("data-overflow") : null,
					scrollY: window.scrollY,
				};
			}),
		failures: (seen) => [
			...(Number(seen.scrollWidth) <= 390 ? [] : [`page is ${String(seen.scrollWidth)}px wide at a 390px viewport`]),
			...expectEqual("20-tab list marks overflow", seen.overflow, true),
			...expectEqual("page loads without scrolling", seen.scrollY, 0),
		],
	},
	{
		// Opened by click, the shortcuts menu must keep its min width and one-line items even at the
		// narrow demo column.
		name: "dropdown-width",
		route: `${BASE}/components/dropdown/`,
		viewport: DESKTOP,
		prepare: openShortcutsMenu,
		measure: (page) =>
			page.evaluate(() => {
				const menu = document.querySelector<HTMLElement>("#dropdown-shortcuts-demo .dropdown-menu");
				const items = [...document.querySelectorAll<HTMLElement>("#dropdown-shortcuts-demo .dropdown-item")];
				return {
					menuWidth: menu ? menu.getBoundingClientRect().width : null,
					items: items.map((item) => {
						const style = getComputedStyle(item);
						return {
							height: item.getBoundingClientRect().height,
							lineHeight: Number.parseFloat(style.lineHeight),
							paddingTop: Number.parseFloat(style.paddingTop),
							paddingBottom: Number.parseFloat(style.paddingBottom),
						};
					}),
				};
			}),
		failures: (seen) => {
			const items = Array.isArray(seen.items) ? seen.items : [];
			const oneLine = items.every((item) => {
				if (typeof item !== "object" || item === null) return false;
				const box = item as { height: number; lineHeight: number; paddingTop: number; paddingBottom: number };
				return box.height <= box.lineHeight + box.paddingTop + box.paddingBottom + 1;
			});
			return [
				...(Number(seen.menuWidth) >= 192 ? [] : [`menu is ${String(seen.menuWidth)}px wide, expected >= 192`]),
				...expectEqual("every item is one line tall", oneLine, true),
			];
		},
	},
	{
		// titleLines={2} clamps the title: neither the action (link/button) nor the plain label may
		// exceed two line boxes, whichever branch the row rendered.
		name: "list-row-clamp-390",
		route: `${BASE}/components/list-row/`,
		viewport: MOBILE,
		measure: (page) =>
			page.evaluate(() => {
				const boxes = [
					...document.querySelectorAll<HTMLElement>(
						"#list-row-clamp-demo .list-row-action, #list-row-clamp-demo .list-row-label",
					),
				].map((el) => ({
					height: el.getBoundingClientRect().height,
					lineHeight: Number.parseFloat(getComputedStyle(el).lineHeight),
				}));
				return { boxes };
			}),
		failures: (seen) => {
			const boxes = (Array.isArray(seen.boxes) ? seen.boxes : []) as Array<{ height: number; lineHeight: number }>;
			const tooTall = boxes.filter((box) => box.height > 2 * box.lineHeight + 1).length;
			return expectEqual("clamped titles taller than two lines", tooTall, 0);
		},
	},
	{
		// The long label truncates inside its row, the row stays inside the nav, and the page never widens.
		name: "nav-list-390",
		route: `${BASE}/components/nav-list/`,
		viewport: MOBILE,
		measure: (page) =>
			page.evaluate(() => {
				const labels = [...document.querySelectorAll<HTMLElement>("#nav-list-demo .nav-item-label")];
				const nav = document.querySelector<HTMLElement>("#nav-list-demo .nav-list");
				return {
					scrollWidth: document.documentElement.scrollWidth,
					truncating: labels.filter((label) => label.scrollWidth > label.clientWidth).length,
					inside:
						nav !== null &&
						labels.every((label) => {
							const item = label.closest(".nav-item");
							return item !== null && item.getBoundingClientRect().right <= nav.getBoundingClientRect().right + 0.5;
						}),
				};
			}),
		failures: (seen) => [
			...(Number(seen.scrollWidth) <= 390 ? [] : [`page is ${String(seen.scrollWidth)}px wide at a 390px viewport`]),
			...(Number(seen.truncating) > 0 ? [] : ["no #nav-list-demo .nav-item-label truncates"]),
			...expectEqual("every .nav-item stays inside the nav", seen.inside, true),
		],
	},
	{
		// Opened from the demo button, the palette is top-anchored with focus on its combobox.
		name: "command-palette-open",
		route: `${BASE}/components/command-palette/`,
		viewport: DESKTOP,
		measure: async (page) => {
			await page.locator("#command-palette-demo").getByRole("button", { name: "open command palette" }).click();
			await page.getByRole("listbox").waitFor({ state: "visible" });
			return page.evaluate(() => ({
				listboxTop: document.querySelector('[role="listbox"]')?.getBoundingClientRect().top ?? null,
				innerHeight: window.innerHeight,
				activeRole: document.activeElement?.getAttribute("role") ?? null,
			}));
		},
		failures: (seen) => [
			...(Number(seen.listboxTop) < Number(seen.innerHeight) / 3
				? []
				: [`listbox top ${String(seen.listboxTop)} is not in the upper third of the viewport`]),
			...expectEqual("focus is on the combobox", seen.activeRole, "combobox"),
		],
	},
	{
		// Prose lists keep their markers and the five-column table scrolls in its own block at 390px.
		name: "prose-390",
		route: `${BASE}/css/prose/`,
		viewport: MOBILE,
		measure: async (page) => {
			// The shot must show the prose sample, not whatever the page loads scrolled to.
			await page.evaluate(() => {
				document.querySelector<HTMLElement>("#prose-demo table")?.scrollIntoView({ block: "center" });
			});
			return page.evaluate(() => {
				const firstLi = document.querySelector<HTMLElement>("#prose-demo ul > li");
				const table = document.querySelector<HTMLElement>("#prose-demo table");
				return {
					marker: firstLi ? getComputedStyle(firstLi).listStyleType : null,
					tableScrollWidth: table ? table.scrollWidth : null,
					tableClientWidth: table ? table.clientWidth : null,
					scrollWidth: document.documentElement.scrollWidth,
				};
			});
		},
		failures: (seen) => [
			...(seen.marker !== null && seen.marker !== "none"
				? []
				: [`first prose li listStyleType is ${String(seen.marker)}, expected a visible marker`]),
			...(Number(seen.tableScrollWidth) > Number(seen.tableClientWidth)
				? []
				: [`prose table does not scroll (${String(seen.tableScrollWidth)} vs ${String(seen.tableClientWidth)})`]),
			...(Number(seen.scrollWidth) <= 390 ? [] : [`page is ${String(seen.scrollWidth)}px wide at a 390px viewport`]),
		],
	},
	{
		// The sheet anchors to the bottom edge and spans the viewport at 390px; Phase 1 never shot an open sheet.
		name: "modal-sheet-390",
		route: `${BASE}/components/modal/`,
		viewport: MOBILE,
		measure: async (page) => {
			await page.getByRole("button", { name: "open sheet" }).click();
			await page.getByRole("dialog").filter({ hasText: "sources" }).waitFor({ state: "visible" });
			return page.evaluate(() => {
				const box = document.querySelector<HTMLElement>(".modal.modal-sheet")?.getBoundingClientRect();
				return {
					bottomGap: box ? Math.round(window.innerHeight - box.bottom) : null,
					width: box ? Math.round(box.width) : null,
					innerWidth: window.innerWidth,
				};
			});
		},
		failures: (seen) => [
			...(seen.bottomGap !== null && Math.abs(Number(seen.bottomGap)) <= 2
				? []
				: [`sheet bottom is ${String(seen.bottomGap)}px off the viewport bottom`]),
			...(seen.width !== null && Math.abs(Number(seen.width) - Number(seen.innerWidth)) <= 2
				? []
				: [`sheet is ${String(seen.width)}px wide at a ${String(seen.innerWidth)}px viewport`]),
		],
	},
	{
		// ArrowDown on the trigger opens the menu and moves focus to its first enabled item.
		name: "dropdown-keyboard-focus",
		route: `${BASE}/components/dropdown/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const section = page.locator("#dropdown-shortcuts-demo");
			await section.scrollIntoViewIfNeeded();
			await section.getByRole("button", { name: "commands" }).focus();
			await page.keyboard.press("ArrowDown");
			await section.locator(".dropdown-menu").waitFor({ state: "visible" });
			return page.evaluate(() => ({
				activeRole: document.activeElement?.getAttribute("role") ?? null,
				activeText: document.activeElement?.textContent ?? null,
			}));
		},
		failures: (seen) => [
			...expectEqual("ArrowDown focuses a menu item", seen.activeRole, "menuitem"),
			...expectEqual("the focused item is the first enabled one", seen.activeText, "new file⌘N"),
		],
	},
	{
		// Arrow-right from the active tab moves roving focus, and the focused tab shows its outline.
		name: "tabs-focus",
		route: `${BASE}/components/tabs/`,
		viewport: DESKTOP,
		measure: async (page) => {
			await page.getByRole("tab", { name: "overview" }).focus();
			await page.keyboard.press("ArrowRight");
			return page.evaluate(() => {
				const active = document.activeElement;
				return {
					role: active?.getAttribute("role") ?? null,
					text: active?.textContent ?? null,
					outlineStyle: active ? getComputedStyle(active).outlineStyle : null,
				};
			});
		},
		failures: (seen) => [
			...expectEqual("ArrowRight moves focus to the next tab", seen.role, "tab"),
			...expectEqual("the next tab is features", seen.text, "features"),
			...(seen.outlineStyle !== null && seen.outlineStyle !== "none"
				? []
				: [`focused tab outline-style is ${String(seen.outlineStyle)}, expected a visible outline`]),
		],
	},
	{
		// At 390px the palette's dialog is an edge-to-edge sheet anchored in the upper third.
		name: "command-palette-390",
		route: `${BASE}/components/command-palette/`,
		viewport: MOBILE,
		measure: async (page) => {
			await page.locator("#command-palette-demo").getByRole("button", { name: "open command palette" }).click();
			await page.getByRole("listbox").waitFor({ state: "visible" });
			return page.evaluate(() => {
				const box = document.querySelector<HTMLElement>(".modal")?.getBoundingClientRect();
				return {
					left: box ? Math.round(box.left) : null,
					width: box ? Math.round(box.width) : null,
					top: box ? Math.round(box.top) : null,
					innerWidth: window.innerWidth,
					innerHeight: window.innerHeight,
				};
			});
		},
		failures: (seen) => [
			...(seen.left !== null && Number(seen.left) >= 0 && Number(seen.left) <= 16
				? []
				: [`palette dialog left is ${String(seen.left)}px, expected 0..16`]),
			...(seen.width !== null && Number(seen.width) >= Number(seen.innerWidth) - 32
				? []
				: [`palette dialog is ${String(seen.width)}px wide at a ${String(seen.innerWidth)}px viewport`]),
			...(seen.top !== null && Number(seen.top) < Number(seen.innerHeight) / 3
				? []
				: [`palette dialog top ${String(seen.top)} is not in the upper third of the viewport`]),
		],
	},
	{
		// #30 recipe C on the dropdown: hover is --bg-alt with no accent bar and no outline; the
		// keyboard highlight adds the inset focus outline in --focus.
		name: "row-states-dropdown",
		route: `${BASE}/components/dropdown/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const [bgAlt, focusColour] = await Promise.all([
				probeColor(page, "var(--bg-alt)"),
				probeColor(page, "var(--focus)"),
			]);
			const section = page.locator("#dropdown-shortcuts-demo");
			await section.scrollIntoViewIfNeeded();
			await section.getByRole("button", { name: "commands" }).click();
			await section.locator(".dropdown-menu").waitFor({ state: "visible" });
			await section.locator(".dropdown-item").first().hover();
			await settle(page);
			const hover = await page.evaluate(() => {
				const item = document.querySelector<HTMLElement>("#dropdown-shortcuts-demo .dropdown-item");
				if (!item) return null;
				const style = getComputedStyle(item);
				return { bg: style.backgroundColor, borderLeft: style.borderLeftWidth, outline: style.outlineStyle };
			});
			await page.keyboard.press("Escape");
			await section.locator(".dropdown-menu").waitFor({ state: "hidden" });
			await section.getByRole("button", { name: "commands" }).focus();
			await page.keyboard.press("ArrowDown");
			await section.locator(".dropdown-menu").waitFor({ state: "visible" });
			await settle(page);
			const keyboard = await page.evaluate(() => {
				const el = document.activeElement;
				if (!el) return null;
				const style = getComputedStyle(el);
				return {
					role: el.getAttribute("role"),
					text: el.textContent,
					outline: style.outlineStyle,
					offset: style.outlineOffset,
					colour: style.outlineColor,
					bg: style.backgroundColor,
				};
			});
			return {
				bgAlt,
				focus: focusColour,
				"hover.bg": hover ? hover.bg : null,
				"hover.borderLeft": hover ? hover.borderLeft : null,
				"hover.outline": hover ? hover.outline : null,
				"keyboard.role": keyboard ? keyboard.role : null,
				"keyboard.text": keyboard ? keyboard.text : null,
				"keyboard.outline": keyboard ? keyboard.outline : null,
				"keyboard.offset": keyboard ? keyboard.offset : null,
				"keyboard.colour": keyboard ? keyboard.colour : null,
				"keyboard.bg": keyboard ? keyboard.bg : null,
			};
		},
		failures: (seen) => [
			...expectEqual("hovered item background is --bg-alt", seen["hover.bg"], seen.bgAlt),
			...expectEqual("hovered item has no left accent bar", seen["hover.borderLeft"], "0px"),
			...expectEqual("hovered item has no outline", seen["hover.outline"], "none"),
			...expectEqual("ArrowDown focuses a menu item", seen["keyboard.role"], "menuitem"),
			...expectEqual("the focused item is the first enabled one", seen["keyboard.text"], "new file⌘N"),
			...expectEqual("keyboard highlight outline is solid", seen["keyboard.outline"], "solid"),
			...expectEqual("keyboard highlight outline offset is -2px", seen["keyboard.offset"], "-2px"),
			...expectEqual("keyboard highlight outline colour is --focus", seen["keyboard.colour"], seen.focus),
			...expectEqual("keyboard highlight background is --bg-alt", seen["keyboard.bg"], seen.bgAlt),
		],
	},
	{
		// #30 recipe C on the palette: the selected row shows the same outline over --bg-alt.
		name: "row-states-palette",
		route: `${BASE}/components/command-palette/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const [bgAlt, focusColour] = await Promise.all([
				probeColor(page, "var(--bg-alt)"),
				probeColor(page, "var(--focus)"),
			]);
			await page.locator("#command-palette-demo").getByRole("button", { name: "open command palette" }).click();
			await page.getByRole("listbox").waitFor({ state: "visible" });
			const selected = await page.evaluate(() => {
				const option = document.querySelector<HTMLElement>('[role="listbox"] [aria-selected="true"]');
				if (!option) return null;
				const style = getComputedStyle(option);
				return {
					bg: style.backgroundColor,
					outline: style.outlineStyle,
					offset: style.outlineOffset,
					colour: style.outlineColor,
					borderLeft: style.borderLeftWidth,
				};
			});
			return {
				bgAlt,
				focus: focusColour,
				"selected.bg": selected ? selected.bg : null,
				"selected.outline": selected ? selected.outline : null,
				"selected.offset": selected ? selected.offset : null,
				"selected.colour": selected ? selected.colour : null,
				"selected.borderLeft": selected ? selected.borderLeft : null,
			};
		},
		failures: (seen) => [
			...expectEqual("selected option background is --bg-alt", seen["selected.bg"], seen.bgAlt),
			...expectEqual("selected option outline is solid", seen["selected.outline"], "solid"),
			...expectEqual("selected option outline offset is -2px", seen["selected.offset"], "-2px"),
			...expectEqual("selected option outline colour is --focus", seen["selected.colour"], seen.focus),
			...expectEqual("selected option has no left accent bar", seen["selected.borderLeft"], "0px"),
		],
	},
	{
		// MultiSelect's keyboard highlight lives on [data-highlighted], styled like :focus-visible.
		name: "row-states-multiselect",
		route: `${BASE}/components/multi-select/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const [bgAlt, focusColour] = await Promise.all([
				probeColor(page, "var(--bg-alt)"),
				probeColor(page, "var(--focus)"),
			]);
			const demo = page.locator("#multi-select-searchable-demo .multi-select");
			await demo.scrollIntoViewIfNeeded();
			await demo.getByRole("button", { name: "Add" }).click();
			await page.keyboard.press("ArrowDown");
			await settle(page);
			const highlighted = await page.evaluate(() => {
				const option = document.querySelector<HTMLElement>(".demo-preview [data-highlighted]");
				if (!option) return null;
				const style = getComputedStyle(option);
				return {
					count: document.querySelectorAll(".demo-preview [data-highlighted]").length,
					outline: style.outlineStyle,
					offset: style.outlineOffset,
					colour: style.outlineColor,
					bg: style.backgroundColor,
				};
			});
			return {
				bgAlt,
				focus: focusColour,
				"highlight.count": highlighted ? highlighted.count : 0,
				"highlight.outline": highlighted ? highlighted.outline : null,
				"highlight.offset": highlighted ? highlighted.offset : null,
				"highlight.colour": highlighted ? highlighted.colour : null,
				"highlight.bg": highlighted ? highlighted.bg : null,
			};
		},
		failures: (seen) => [
			...expectEqual("exactly one highlighted option", seen["highlight.count"], 1),
			...expectEqual("highlight outline is solid", seen["highlight.outline"], "solid"),
			...expectEqual("highlight outline offset is -2px", seen["highlight.offset"], "-2px"),
			...expectEqual("highlight outline colour is --focus", seen["highlight.colour"], seen.focus),
			...expectEqual("highlight background is --bg-alt", seen["highlight.bg"], seen.bgAlt),
		],
	},
	{
		// #32 pressed look: the latched 14% wash on pressed buttons, transparent when unpressed,
		// and the tone's foreground on a toned pressed button.
		name: "button-pressed",
		route: `${BASE}/components/button/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const [wash, errorFg] = await Promise.all([
				probeColor(page, "color-mix(in oklch, var(--accent) 14%, transparent)"),
				probeColor(page, "var(--error-fg)"),
			]);
			const read = (label: string) =>
				page.evaluate((aria_label) => {
					const el = document.querySelector<HTMLElement>(`#button-pressed-demo button[aria-label="${aria_label}"]`);
					if (!el) return null;
					const style = getComputedStyle(el);
					return { bg: style.backgroundColor, colour: style.color };
				}, label);
			const [unreadPressed, unread, mutePressed] = await Promise.all([
				read("unread only pressed"),
				read("unread only unpressed"),
				read("mute pressed"),
			]);
			return {
				wash,
				errorFg,
				"pressed.bg": unreadPressed ? unreadPressed.bg : null,
				"unpressed.bg": unread ? unread.bg : null,
				"errorPressed.colour": mutePressed ? mutePressed.colour : null,
			};
		},
		failures: (seen) => [
			...expectEqual("pressed button background is the 14% wash", seen["pressed.bg"], seen.wash),
			...expectEqual("unpressed button background is transparent", seen["unpressed.bg"], "rgba(0, 0, 0, 0)"),
			...expectEqual("error-toned pressed colour is --error-fg", seen["errorPressed.colour"], seen.errorFg),
		],
	},
	...tapVisualChecks,
	{
		// #33 within #31: the open menu renders in the top layer, so nothing overlays its items and
		// every item hit-tests as itself.
		name: "tap-no-steal-dropdown-open",
		route: `${BASE}/components/dropdown/`,
		viewport: MOBILE,
		touch: true,
		prepare: openFlipMenu,
		measure: (page) => noSteal(page, "#dropdown-flip-demo .dropdown-menu"),
		failures: (seen) => noStealFailures(seen, "dropdown"),
	},
	...tapNoStealChecks,
	{
		// #33: the standalone "settings" button grows to exactly 44×44 under coarse; the adjacent
		// run keeps the shared sides closed, outer ends and block axis extend.
		name: "tap-hit-area-toolbar",
		route: `${BASE}/components/button/`,
		viewport: MOBILE,
		touch: true,
		measure: async (page) => {
			await page.locator("#button-toolbar-demo").scrollIntoViewIfNeeded();
			const seen: Record<string, unknown> = {};
			const test = async (label: string, rect: Rect | null, probes: (name: string, box: Rect) => Probe[]) => {
				seen[`${label}.found`] = rect !== null;
				if (!rect) return;
				for (const probe of probes(label, rect)) {
					seen[probe.side] = await hits(page, `#button-toolbar-demo button[aria-label="${label}"]`, probe.x, probe.y);
				}
			};
			await test(
				"settings",
				await rectsOf(page, '#button-toolbar-demo button[aria-label="settings"]'),
				(label, rect) => [...edgeProbes(`${label}.inside`, rect, 1), ...edgeProbes(`${label}.outside`, rect, -2)],
			);
			await test(
				"bookmark",
				await rectsOf(page, '#button-toolbar-demo button[aria-label="bookmark"]'),
				(label, rect) => [
					...edgeProbes(`${label}.extended`, rect, 1, ["top"]),
					{ side: "bookmark.rightEdge", x: rect.x + rect.w - 1, y: rect.y + rect.h / 2 },
				],
			);
			await test(
				"open original",
				await rectsOf(page, '#button-toolbar-demo button[aria-label="open original"]'),
				(_label, rect) => [{ side: "openOriginal.leftEdge", x: rect.x + 1, y: rect.y + rect.h / 2 }],
			);
			await test("back", await rectsOf(page, '#button-toolbar-demo button[aria-label="back"]'), (label, rect) => [
				...edgeProbes(`${label}.extended`, rect, 1, ["left"]),
			]);
			return seen;
		},
		failures: (seen) =>
			hitExpectations(seen, {
				"settings.found": true,
				"settings.inside.left": true,
				"settings.inside.right": true,
				"settings.inside.top": true,
				"settings.inside.bottom": true,
				"settings.outside.left": false,
				"settings.outside.right": false,
				"settings.outside.top": false,
				"settings.outside.bottom": false,
				"bookmark.found": true,
				"bookmark.extended.top": true,
				"bookmark.rightEdge": true,
				"open original.found": true,
				"openOriginal.leftEdge": true,
				"back.found": true,
				"back.extended.left": true,
			}),
	},
	{
		// #33 axis rule: a segmented item extends on the block axis only.
		name: "tap-hit-area-segmented",
		route: `${BASE}/components/segmented-control/`,
		viewport: MOBILE,
		touch: true,
		measure: async (page) => {
			await page.locator(".demo-preview .segmented").first().scrollIntoViewIfNeeded();
			const selector = ".demo-preview .segmented-item";
			const rect = await rectsOf(page, selector);
			const seen: Record<string, unknown> = { found: rect !== null };
			if (!rect) return seen;
			for (const probe of edgeProbes("item.extended", rect, 1, ["top", "bottom"])) {
				seen[probe.side] = await hits(page, selector, probe.x, probe.y);
			}
			const centreY = rect.y + rect.h / 2;
			seen["item.leftOutside"] = await hits(page, selector, rect.x - 2, centreY);
			seen["item.rightOutside"] = await hits(page, selector, rect.x + rect.w + 2, centreY);
			return seen;
		},
		failures: (seen) =>
			hitExpectations(seen, {
				found: true,
				"item.extended.top": true,
				"item.extended.bottom": true,
				"item.leftOutside": false,
				"item.rightOutside": false,
			}),
	},
	{
		// #33: stacked checkboxes grow to 44 on both axes; a band never covers the label below's box.
		name: "tap-hit-area-checkbox",
		route: `${BASE}/components/checkbox/`,
		viewport: MOBILE,
		touch: true,
		measure: async (page) => {
			await page.locator("#checkbox-stack-demo").scrollIntoViewIfNeeded();
			const notifySel = "#checkbox-stack-demo .checkbox:has(#checkbox-notify-me)";
			const digestSel = "#checkbox-stack-demo .checkbox:has(#checkbox-daily-digest)";
			const seen: Record<string, unknown> = {};
			const notify = await rectsOf(page, notifySel);
			const digest = await rectsOf(page, digestSel);
			if (notify) {
				const centreX = notify.x + notify.w / 2;
				const extY = Math.max(0, (TAP_TARGET - notify.h) / 2);
				seen["notify.extended.top"] = await hits(page, notifySel, centreX, notify.y - extY + 1);
				// Both bands overlap in the stack gap; D5 rule 4: the later sibling ("daily digest")
				// wins the shared strip, so the lower band point resolves to it, not to "notify me".
				const bandY = notify.y + notify.h + extY - 1;
				seen["notify.bottomBand.hitsNotify"] = await hits(page, notifySel, centreX, bandY);
				seen["notify.bottomBand.hitsDigest"] = digest ? await hits(page, digestSel, centreX, bandY) : null;
			}
			if (digest) {
				for (const probe of edgeProbes("digest.extended", digest, 1, ["top", "bottom"])) {
					seen[probe.side] = await hits(page, digestSel, probe.x, probe.y);
				}
				const centreX = digest.x + digest.w / 2;
				const centreY = digest.y + digest.h / 2;
				const corners: Array<[string, number, number]> = [
					["digest.topLeft", digest.x + 1, digest.y + 1],
					["digest.topRight", digest.x + digest.w - 1, digest.y + 1],
					["digest.centre", centreX, centreY],
					["digest.bottomLeft", digest.x + 1, digest.y + digest.h - 1],
					["digest.bottomRight", digest.x + digest.w - 1, digest.y + digest.h - 1],
				];
				for (const [key, x, y] of corners) {
					seen[key] = await hits(page, notifySel, x, y);
				}
			}
			return seen;
		},
		failures: (seen) =>
			hitExpectations(seen, {
				"notify.extended.top": true,
				"notify.bottomBand.hitsNotify": false,
				"notify.bottomBand.hitsDigest": true,
				"digest.extended.top": true,
				"digest.extended.bottom": true,
				"digest.topLeft": false,
				"digest.topRight": false,
				"digest.centre": false,
				"digest.bottomLeft": false,
				"digest.bottomRight": false,
			}),
	},
	{
		// #33 destructive-adjacent rule: the remove grows upward but never over its own chip label.
		name: "tap-hit-area-badge",
		route: `${BASE}/components/badge/`,
		viewport: MOBILE,
		touch: true,
		measure: async (page) => {
			await page.locator("#badge-removable-demo").scrollIntoViewIfNeeded();
			const removeSel = "#badge-removable-demo button.badge-remove";
			const chipSel = "#badge-removable-demo .badge";
			const seen: Record<string, unknown> = {};
			const remove = await rectsOf(page, removeSel);
			if (remove) {
				const centreX = remove.x + remove.w / 2;
				const extY = Math.max(0, (TAP_TARGET - remove.h) / 2);
				seen["remove.extended.top"] = await hits(page, removeSel, centreX, remove.y - extY + 1);
			}
			const chip = await rectsOf(page, chipSel);
			if (chip) {
				seen["chipLabel.left"] = await hits(page, removeSel, chip.x + 2, chip.y + chip.h / 2);
			}
			return seen;
		},
		failures: (seen) => hitExpectations(seen, { "remove.extended.top": true, "chipLabel.left": false }),
	},
	{
		// #33: the modal's × hits across its full 44×44 box; D8: its icon renders 16×16.
		name: "tap-hit-area-modal",
		route: `${BASE}/components/modal/`,
		viewport: MOBILE,
		touch: true,
		prepare: openBasicModal,
		measure: async (page) => {
			const selector = "dialog[open] .modal-close";
			const rect = await rectsOf(page, selector);
			const seen: Record<string, unknown> = { found: rect !== null };
			if (!rect) return seen;
			for (const probe of edgeProbes("modalClose.inside", rect, 1)) {
				seen[probe.side] = await hits(page, selector, probe.x, probe.y);
			}
			seen.closeSvg = await page.evaluate((sel) => {
				const el = document.querySelector(sel);
				if (!el) return null;
				const box = el.getBoundingClientRect();
				return `${String(Math.round(box.width))}x${String(Math.round(box.height))}`;
			}, "dialog[open] .modal-close svg");
			return seen;
		},
		failures: (seen) => [
			...hitExpectations(seen, {
				found: true,
				"modalClose.inside.left": true,
				"modalClose.inside.right": true,
				"modalClose.inside.top": true,
				"modalClose.inside.bottom": true,
			}),
			...expectEqual("modal close icon renders 16×16", seen.closeSvg, "16x16"),
		],
	},
	{
		// #33 opt-out: --tap-target: 0px switches every extension off.
		name: "tap-opt-out",
		route: `${BASE}/components/button/`,
		viewport: MOBILE,
		touch: true,
		measure: async (page) => {
			await page.locator("#button-toolbar-demo").scrollIntoViewIfNeeded();
			const before = await hitsAboveSettings(page);
			await page.evaluate(() => {
				document.documentElement.style.setProperty("--tap-target", "0px");
			});
			await settle(page);
			const after = await hitsAboveSettings(page);
			return { before, after };
		},
		failures: (seen) => [
			...expectEqual("2px above settings hits it at the default --tap-target", seen.before, true),
			...expectEqual("2px above settings misses at --tap-target: 0px", seen.after, false),
		],
	},
	{
		// #33: no extension at all on fine pointers, so the same point misses on a desktop context.
		name: "tap-fine-390",
		route: `${BASE}/components/button/`,
		viewport: MOBILE,
		measure: async (page) => {
			await page.locator("#button-toolbar-demo").scrollIntoViewIfNeeded();
			return { hit: await hitsAboveSettings(page) };
		},
		failures: (seen) => expectEqual("no hit area on fine pointers: 2px above settings misses", seen.hit, false),
	},
	{
		// #36: the ten glyphs render at 16 and the same ten at 20 px in #icon-demo.
		name: "icon-sizes",
		route: `${BASE}/components/icon/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => ({
				sizes: [...document.querySelectorAll("#icon-demo svg.icon")].map((svg) =>
					Math.round(svg.getBoundingClientRect().width),
				),
			})),
		failures: (seen) => {
			const sizes = Array.isArray(seen.sizes) ? seen.sizes : [];
			return [
				...expectEqual("icon glyph count (eleven glyphs × two sizes)", sizes.length, 22),
				...expectEqual(
					"the first eleven glyphs render at 16px",
					sizes.slice(0, 11),
					Array.from({ length: 11 }, () => 16),
				),
				...expectEqual(
					"the second eleven glyphs render at 20px",
					sizes.slice(11),
					Array.from({ length: 11 }, () => 20),
				),
			];
		},
	},
	{
		// #31: the panel escapes the clipping scroll pane — it is in the top layer (the UA [popover]
		// state), sits fully inside the viewport, and its corner hit-tests to itself.
		name: "popover-escape-clip",
		route: `${BASE}/components/popover/`,
		viewport: DESKTOP,
		prepare: openClipPopover,
		measure: async (page) => {
			await settle(page);
			return page.evaluate(() => {
				const panel = document.querySelector<HTMLElement>("#popover-clip-demo .popover-panel");
				if (!panel) return { found: false, open: false, inside: false, hit: false };
				const box = panel.getBoundingClientRect();
				const top = document.elementFromPoint(box.left + 4, box.top + 4);
				return {
					found: true,
					open: panel.matches(":popover-open"),
					inside: box.left >= 0 && box.top >= 0 && box.right <= window.innerWidth && box.bottom <= window.innerHeight,
					hit: top !== null && (top === panel || panel.contains(top)),
				};
			});
		},
		failures: (seen) => [
			...expectEqual("a panel is open", seen.found, true),
			...expectEqual("the panel matches(:popover-open)", seen.open, true),
			...expectEqual("the panel rect is inside the viewport", seen.inside, true),
			...expectEqual("the panel's top-left corner hit-tests to itself", seen.hit, true),
		],
	},
	{
		// #31: a transform/container-type ancestor must not offset the panel: in viewport space the
		// bottom-end panel's right edge tracks the trigger's right edge, one --space-xs below.
		name: "popover-transform",
		route: `${BASE}/components/popover/`,
		viewport: DESKTOP,
		prepare: openTransformPopover,
		measure: async (page) => {
			const gap = await page.evaluate(() => {
				const probe = document.createElement("div");
				probe.style.width = "var(--space-xs)";
				document.body.append(probe);
				const width = Number.parseFloat(getComputedStyle(probe).width);
				probe.remove();
				return width;
			});
			await settle(page);
			return page.evaluate((gap_value) => {
				const panel = document.querySelector<HTMLElement>("#popover-transform-demo .popover-panel");
				const trigger = document.querySelector<HTMLElement>("#popover-transform-demo button");
				if (!panel || !trigger) return { found: false, topOffset: 0, rightOffset: 0 };
				const panelBox = panel.getBoundingClientRect();
				const triggerBox = trigger.getBoundingClientRect();
				return {
					found: true,
					topOffset: panelBox.top - (triggerBox.bottom + gap_value),
					rightOffset: panelBox.right - triggerBox.right,
				};
			}, gap);
		},
		failures: (seen) => [
			...expectEqual("a panel is open", seen.found, true),
			...(Math.abs(Number(seen.topOffset)) <= 1
				? []
				: [`panel top is ${String(seen.topOffset)}px off trigger.bottom + --space-xs`]),
			...(Math.abs(Number(seen.rightOffset)) <= 1
				? []
				: [`panel right edge is ${String(seen.rightOffset)}px off the trigger's right edge (bottom-end)`]),
		],
	},
	{
		// #31: with no room below, the menu flips to the top side and stays inside the viewport.
		name: "dropdown-flip",
		route: `${BASE}/components/dropdown/`,
		viewport: DESKTOP,
		prepare: openFlipMenu,
		measure: async (page) => {
			await settle(page);
			return page.evaluate(() => {
				const menu = document.querySelector<HTMLElement>("#dropdown-flip-demo .dropdown-menu");
				const trigger = document.querySelector<HTMLElement>('#dropdown-flip-demo button[aria-label="row actions"]');
				if (!menu || !trigger) return { found: false, side: null, flipped: false, inside: false };
				const menuBox = menu.getBoundingClientRect();
				const triggerBox = trigger.getBoundingClientRect();
				return {
					found: true,
					side: menu.dataset.side ?? null,
					flipped: menuBox.bottom <= triggerBox.top,
					inside:
						menuBox.left >= 0 &&
						menuBox.top >= 0 &&
						menuBox.right <= window.innerWidth &&
						menuBox.bottom <= window.innerHeight,
				};
			});
		},
		failures: (seen) => [
			...expectEqual("a menu is open", seen.found, true),
			...expectEqual("the menu flipped above the trigger", seen.side, "top"),
			...expectEqual("the menu bottom sits at or above the trigger top", seen.flipped, true),
			...expectEqual("the menu is inside the viewport", seen.inside, true),
		],
	},
	{
		// A layout shift with no scroll or resize: the open menu follows its trigger.
		name: "dropdown-follows-trigger",
		route: `${BASE}/components/dropdown/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const target = {
				trigger: '#dropdown-flip-demo button[aria-label="row actions"]',
				menu: "#dropdown-flip-demo .dropdown-menu",
			};
			// Scroll anchoring would scroll the page to compensate, and a scroll re-places the menu by itself.
			await page.addStyleTag({ content: "* { overflow-anchor: none !important; }" });
			await page.locator(target.trigger).evaluate((el) => {
				el.scrollIntoView({ block: "center" });
			});
			await page.locator(target.trigger).click();
			await page.locator(target.menu).waitFor({ state: "visible" });
			await settle(page);
			await page.evaluate(tagFocused);
			const before = await page.evaluate(readBeside, target);
			await page.evaluate(() => {
				const spacer = document.createElement("div");
				spacer.style.height = "120px";
				document.querySelector("#dropdown-flip-demo")?.before(spacer);
			});
			await settle(page);
			return { before, after: await page.evaluate(readBeside, target) };
		},
		failures: (seen) => besideFailures(seen.before as Beside, seen.after as Beside),
	},
	{
		// #31: Escape inside a menu inside a Modal closes only the menu; a second Escape closes it.
		name: "dropdown-in-modal",
		route: `${BASE}/components/dropdown/`,
		viewport: DESKTOP,
		prepare: openDropdownInModal,
		measure: async (page) => {
			await settle(page);
			await page.keyboard.press("Escape");
			await settle(page);
			const first = await page.evaluate(() => ({
				menu: document.querySelector("dialog[open] .dropdown-menu") !== null,
				dialog: document.querySelector("dialog[open]") !== null,
			}));
			await page.keyboard.press("Escape");
			await settle(page);
			const second = await page.evaluate(() => document.querySelector("dialog[open]") !== null);
			return { menuAfterFirst: first.menu, dialogAfterFirst: first.dialog, dialogAfterSecond: second };
		},
		failures: (seen) => [
			...expectEqual("the first Escape closed the menu", seen.menuAfterFirst, false),
			...expectEqual("the first Escape kept the dialog open", seen.dialogAfterFirst, true),
			...expectEqual("the second Escape closed the dialog", seen.dialogAfterSecond, false),
		],
	},
	{
		// #29: autofocus wins; a read-only modal keeps focus on the dialog; × is never the default.
		name: "modal-initial-focus",
		route: `${BASE}/components/modal/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const read = () =>
				page.evaluate(() => {
					const active = document.activeElement;
					return {
						id: active instanceof HTMLElement && active.id !== "" ? active.id : null,
						dialog: active instanceof HTMLDialogElement,
						close: active !== null && active.closest(".modal-close") !== null,
					};
				});
			await page.locator("#modal-readonly-demo").getByRole("button", { name: "open shortcuts" }).click();
			await page.getByRole("dialog").filter({ hasText: "keyboard shortcuts" }).waitFor({ state: "visible" });
			await settle(page);
			const readonly = await read();
			await page.keyboard.press("Escape");
			await page.getByRole("button", { name: "open basic modal" }).click();
			await page.getByRole("dialog").filter({ hasText: "basic modal" }).waitFor({ state: "visible" });
			await settle(page);
			const basic = await read();
			await page.keyboard.press("Escape");
			// The form modal stays open so the check's own screenshot shows the autofocus state.
			await page.locator("#modal-form-demo").getByRole("button", { name: "open form modal" }).click();
			await page.getByRole("dialog").filter({ hasText: "subscribe" }).waitFor({ state: "visible" });
			await settle(page);
			const form = await read();
			return { "form.id": form.id, "readonly.dialog": readonly.dialog, "basic.close": basic.close };
		},
		failures: (seen) => [
			...expectEqual("the form modal focuses the autofocus field", seen["form.id"], "modal-form-url"),
			...expectEqual("the read-only modal focuses the dialog itself", seen["readonly.dialog"], true),
			...expectEqual("the basic modal does not pre-activate ×", seen["basic.close"], false),
		],
	},
	{
		// #35: full placement covers the viewport edge to edge, square-cornered, with the body
		// scrolling under a header pinned at the top.
		name: "modal-full-390",
		route: `${BASE}/components/modal/`,
		viewport: MOBILE,
		measure: async (page) => {
			await page.getByRole("button", { name: "open full sheet" }).click();
			await page.getByRole("dialog").filter({ hasText: "all sources" }).waitFor({ state: "visible" });
			await settle(page);
			const before = await page.evaluate(() => {
				const dialog = document.querySelector<HTMLElement>(".modal.modal-full");
				const body = document.querySelector<HTMLElement>(".modal.modal-full .modal-body");
				if (!dialog || !body)
					return { found: false, left: 0, top: 0, width: 0, height: 0, radius: null, scrolls: false };
				const box = dialog.getBoundingClientRect();
				return {
					found: true,
					left: box.left,
					top: box.top,
					width: box.width,
					height: box.height,
					innerWidth: window.innerWidth,
					innerHeight: window.innerHeight,
					radius: getComputedStyle(dialog).borderRadius,
					scrolls: body.scrollHeight > body.clientHeight,
				};
			});
			await page.evaluate(() => {
				const body = document.querySelector<HTMLElement>(".modal.modal-full .modal-body");
				if (body) body.scrollTop = body.scrollHeight;
			});
			await settle(page);
			const headerTop = await page.evaluate(() => {
				const header = document.querySelector<HTMLElement>(".modal.modal-full .modal-header");
				return header ? header.getBoundingClientRect().top : null;
			});
			return { ...before, headerTop };
		},
		failures: (seen) => {
			if (seen.found !== true) return ["no open .modal.modal-full dialog"];
			return [
				...offByOne("dialog left", seen.left, 0),
				...offByOne("dialog top", seen.top, 0),
				...offByOne("dialog width", seen.width, Number(seen.innerWidth)),
				...offByOne("dialog height", seen.height, Number(seen.innerHeight)),
				...expectEqual("dialog border-radius", seen.radius, "0px"),
				...expectEqual("the modal body scrolls", seen.scrolls, true),
				...(Math.abs(Number(seen.headerTop)) <= 1
					? []
					: [`header top after scrolling the body is ${String(seen.headerTop)}, expected 0 (±1)`]),
			];
		},
	},
	{
		// #34: the mockup rank over the demo commands, in the default group order: groups ordered by
		// their best score (ties by first appearance), highlight on the best match.
		name: "command-palette-ranked",
		route: `${BASE}/components/command-palette/`,
		viewport: DESKTOP,
		prepare: openRankedPalette,
		measure: async (page) => {
			await page.keyboard.type("bo");
			await settle(page);
			return page.evaluate(() => {
				const options = [...document.querySelectorAll<HTMLElement>('[role="listbox"] [role="option"]')];
				const first = options.at(0);
				const labels = [...document.querySelectorAll<HTMLElement>('[role="listbox"] .command-palette-group-label')];
				return {
					firstLabel: first ? first.textContent.trim() : null,
					firstSelected: first?.getAttribute("aria-selected") === "true",
					groups: labels.map((label) => label.textContent.trim()),
				};
			});
		},
		failures: (seen) => [
			...expectEqual("the best match ('Bookmarks') leads", seen.firstLabel, "Bookmarks"),
			...expectEqual("the leading option is aria-selected", seen.firstSelected, true),
			...expectEqual("groups are ordered by their best score", seen.groups, ["Go to", "Items", "Actions"]),
		],
	},
	// --- phase 1 registrations (U2–U8, U12) -------------------------------------

	{
		// U2: the open MultiSelect menu is in the top layer, so the part of the panel that lies
		// outside the overflow:hidden (+ transform) ancestor is still painted and hit-testable.
		name: "multi-select-clip",
		route: `${BASE}/components/multi-select/`,
		viewport: { width: 390, height: 600 },
		prepare: openMultiSelectClipMenu,
		measure: async (page) => {
			await settle(page);
			return page.evaluate(() => {
				const panel = document.querySelector<HTMLElement>("#multi-select-clip-demo .multi-select-menu");
				if (!panel) return { found: false };
				const panelBox = panel.getBoundingClientRect();
				let clip: DOMRect | null = null;
				for (
					let el: HTMLElement | null = panel.parentElement;
					el && el.id !== "multi-select-clip-demo";
					el = el.parentElement
				) {
					const style = getComputedStyle(el);
					if (style.overflowX !== "visible" || style.overflowY !== "visible") {
						clip = el.getBoundingClientRect();
						break;
					}
				}
				const inset = 4;
				const corners: Array<[number, number]> = [
					[panelBox.x + inset, panelBox.y + inset],
					[panelBox.right - inset, panelBox.y + inset],
					[panelBox.x + inset, panelBox.bottom - inset],
					[panelBox.right - inset, panelBox.bottom - inset],
				];
				// Probe a panel corner that lies OUTSIDE the clipping ancestor's rect; only the top
				// layer can paint (and hit-test) there.
				const probe = corners.find(
					([corner_x, corner_y]) =>
						clip === null ||
						corner_x < clip.left ||
						corner_x > clip.right ||
						corner_y < clip.top ||
						corner_y > clip.bottom,
				);
				const top = probe ? document.elementFromPoint(probe[0], probe[1]) : null;
				return {
					found: true,
					open: panel.matches(":popover-open"),
					clipFound: clip !== null,
					escapes:
						clip !== null &&
						(panelBox.right > clip.right + 0.5 ||
							panelBox.left < clip.left - 0.5 ||
							panelBox.bottom > clip.bottom + 0.5 ||
							panelBox.top < clip.top - 0.5),
					probed: probe !== undefined,
					hit: probe !== undefined && top !== null && (top === panel || panel.contains(top)),
					insideViewport:
						panelBox.left >= 0 &&
						panelBox.top >= 0 &&
						panelBox.right <= window.innerWidth &&
						panelBox.bottom <= window.innerHeight,
				};
			});
		},
		failures: (seen) => [
			...expectEqual("an open MultiSelect menu renders in the demo", seen.found, true),
			...expectEqual("the menu matches(:popover-open)", seen.open, true),
			...expectEqual("a clipping ancestor wraps the demo", seen.clipFound, true),
			...expectEqual("the panel rect escapes the clipping ancestor", seen.escapes, true),
			...expectEqual("a panel corner lies outside the clipping ancestor", seen.probed, true),
			...expectEqual("that outside corner hit-tests to the panel", seen.hit, true),
			...expectEqual("the panel is fully inside the viewport", seen.insideViewport, true),
		],
	},
	{
		// U2: Escape inside a searchable MultiSelect inside a Modal closes only the menu.
		name: "multi-select-in-modal",
		route: `${BASE}/components/multi-select/`,
		viewport: DESKTOP,
		prepare: openMultiSelectInModal,
		measure: async (page) => {
			await settle(page);
			const searchFocused = await page.evaluate(() => {
				const menu = document.querySelector("dialog[open] .multi-select-menu");
				const active = document.activeElement;
				return menu !== null && active instanceof HTMLInputElement && menu.contains(active);
			});
			await page.keyboard.press("Escape");
			await settle(page);
			const first = await page.evaluate(() => ({
				menu: document.querySelector("dialog[open] .multi-select-menu") !== null,
				dialog: document.querySelector("dialog[open]") !== null,
			}));
			await page.keyboard.press("Escape");
			await settle(page);
			const second = await page.evaluate(() => document.querySelector("dialog[open]") !== null);
			return {
				searchFocused,
				menuAfterFirst: first.menu,
				dialogAfterFirst: first.dialog,
				dialogAfterSecond: second,
			};
		},
		failures: (seen) => [
			...expectEqual("opening the menu focuses the search input", seen.searchFocused, true),
			...expectEqual("the first Escape closed the menu", seen.menuAfterFirst, false),
			...expectEqual("the first Escape kept the dialog open", seen.dialogAfterFirst, true),
			...expectEqual("the second Escape closed the dialog", seen.dialogAfterSecond, false),
		],
	},
	{
		// U9: Escape inside a Combobox inside a Modal closes only the menu, like Dropdown.
		name: "combobox-in-modal",
		route: `${BASE}/components/combobox/`,
		viewport: DESKTOP,
		prepare: openComboboxInModal,
		measure: async (page) => {
			await settle(page);
			await page.keyboard.press("Escape");
			await settle(page);
			const first = await page.evaluate(() => ({
				menu: document.querySelector("dialog[open] .combobox-menu") !== null,
				dialog: document.querySelector("dialog[open]") !== null,
			}));
			await page.keyboard.press("Escape");
			await settle(page);
			const second = await page.evaluate(() => document.querySelector("dialog[open]") !== null);
			return {
				menuAfterFirst: first.menu,
				dialogAfterFirst: first.dialog,
				dialogAfterSecond: second,
			};
		},
		failures: (seen) => [
			...expectEqual("the first Escape closed the menu", seen.menuAfterFirst, false),
			...expectEqual("the first Escape kept the dialog open", seen.dialogAfterFirst, true),
			...expectEqual("the second Escape closed the dialog", seen.dialogAfterSecond, false),
		],
	},
	{
		// U9: the open listbox is in the top layer, so the overflow:hidden + container-type +
		// transform ancestors cannot clip or offset it.
		name: "combobox-clip",
		route: `${BASE}/components/combobox/`,
		viewport: DESKTOP,
		prepare: openComboboxClipMenu,
		measure: async (page) => {
			await settle(page);
			return page.evaluate(() => {
				const panel = document.querySelector<HTMLElement>("#combobox-clip-demo .combobox-menu");
				if (!panel) return { found: false };
				const box = panel.getBoundingClientRect();
				const top = document.elementFromPoint(box.x + 3, box.y + 3);
				return {
					found: true,
					open: panel.matches(":popover-open"),
					inside: box.left >= 0 && box.top >= 0 && box.right <= window.innerWidth && box.bottom <= window.innerHeight,
					hit: top !== null && (top === panel || panel.contains(top)),
				};
			});
		},
		failures: (seen) => [
			...expectEqual("a listbox is open", seen.found, true),
			...expectEqual("the listbox matches(:popover-open)", seen.open, true),
			...expectEqual("the listbox rect is inside the viewport", seen.inside, true),
			...expectEqual("the listbox's top-left corner hit-tests to itself", seen.hit, true),
		],
	},
	{
		// U3: every hairline is 1px with the same --border background; the label is 12px and the
		// vertical separator fills its cluster.
		name: "separator-hairline",
		route: `${BASE}/components/separator/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const border = await probeColor(page, "var(--border)");
			const read = (selector: string) =>
				page.evaluate((sel) => {
					const el = document.querySelector<HTMLElement>(sel);
					if (!el) return null;
					const style = getComputedStyle(el);
					const before = getComputedStyle(el, "::before");
					const after = getComputedStyle(el, "::after");
					return {
						height: style.height,
						width: style.width,
						alignSelf: style.alignSelf,
						beforeHeight: before.height,
						beforeBg: before.backgroundColor,
						afterHeight: after.height,
						afterBg: after.backgroundColor,
					};
				}, selector);
			const [bare, labelled, vertical] = await Promise.all([
				read(".demo-preview .separator-horizontal:not(.separator-has-label)"),
				read(".demo-preview .separator-has-label"),
				read(".demo-preview .separator-vertical"),
			]);
			const [label, cluster] = await Promise.all([
				page.evaluate(() => {
					const el = document.querySelector<HTMLElement>(".demo-preview .separator-label");
					return el ? { fontSize: getComputedStyle(el).fontSize } : null;
				}),
				page.evaluate(() => {
					const el = document.querySelector<HTMLElement>(".demo-preview .separator-vertical");
					const parent = el?.parentElement;
					return {
						height: el ? el.getBoundingClientRect().height : null,
						parent: parent ? parent.clientHeight : null,
					};
				}),
			]);
			return {
				border,
				"bare.height": bare ? bare.height : null,
				"labelled.beforeHeight": labelled ? labelled.beforeHeight : null,
				"labelled.beforeBg": labelled ? labelled.beforeBg : null,
				"labelled.afterHeight": labelled ? labelled.afterHeight : null,
				"labelled.afterBg": labelled ? labelled.afterBg : null,
				"label.fontSize": label ? label.fontSize : null,
				"vertical.width": vertical ? vertical.width : null,
				"vertical.alignSelf": vertical ? vertical.alignSelf : null,
				"vertical.height": cluster.height,
				"vertical.clusterHeight": cluster.parent,
			};
		},
		failures: (seen) => [
			...expectEqual("bare rule height is 1px", seen["bare.height"], "1px"),
			...expectEqual("labelled rule ::before height is 1px", seen["labelled.beforeHeight"], "1px"),
			...expectEqual("labelled rule ::after height is 1px", seen["labelled.afterHeight"], "1px"),
			...expectEqual("labelled ::before matches the bare rule colour", seen["labelled.beforeBg"], seen.border),
			...expectEqual("labelled ::after matches the bare rule colour", seen["labelled.afterBg"], seen.border),
			...expectEqual("label font-size is 12px", seen["label.fontSize"], "12px"),
			...expectEqual("vertical width is 1px", seen["vertical.width"], "1px"),
			...expectEqual("vertical stretches in its cluster", seen["vertical.alignSelf"], "stretch"),
			...(Number(seen["vertical.height"]) > 0 &&
			Number(seen["vertical.height"]) >= Number(seen["vertical.clusterHeight"]) - 1
				? []
				: [
						`vertical separator is ${String(seen["vertical.height"])}px tall in a ${String(seen["vertical.clusterHeight"])}px cluster`,
					]),
		],
	},
	{
		// U4: the track is 6px of --border; a determinate fill is its value %; the indeterminate
		// fill keeps its stripes painted but the animation is off under reduced motion.
		name: "progress-stripes",
		route: `${BASE}/components/progress/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const border = await probeColor(page, "var(--border)");
			const stripes = await page.evaluate((border_colour) => {
				const track = document.querySelector<HTMLElement>("#progress-stripes-demo .progress-track");
				const fill = document.querySelector<HTMLElement>(
					"#progress-stripes-demo .progress-indeterminate .progress-fill",
				);
				const trackStyle = track ? getComputedStyle(track) : null;
				const fillStyle = fill ? getComputedStyle(fill) : null;
				return {
					border: border_colour,
					"track.height": trackStyle ? trackStyle.height : null,
					"track.bg": trackStyle ? trackStyle.backgroundColor : null,
					"fill.gradient": fillStyle ? fillStyle.backgroundImage : null,
					"fill.animation": fillStyle ? fillStyle.animationName : null,
				};
			}, border);
			const ratio = await page.evaluate(() => {
				const track = document.querySelector<HTMLElement>("#progress-label-above-demo .progress-track");
				const fill = track?.querySelector<HTMLElement>(".progress-fill");
				if (!track || !fill) return null;
				const trackWidth = track.getBoundingClientRect().width;
				return trackWidth > 0 ? fill.getBoundingClientRect().width / trackWidth : null;
			});
			return { ...stripes, "determinate.ratio": ratio };
		},
		failures: (seen) => [
			...expectEqual("track height is 6px", seen["track.height"], "6px"),
			...expectEqual("track background is --border", seen["track.bg"], seen.border),
			...(typeof seen["fill.gradient"] === "string" && seen["fill.gradient"].includes("repeating-linear-gradient")
				? []
				: [
						`indeterminate fill background-image is ${JSON.stringify(seen["fill.gradient"])}, expected repeating-linear-gradient`,
					]),
			...expectEqual("reduced motion leaves the stripes painted but unanimated", seen["fill.animation"], "none"),
			...(typeof seen["determinate.ratio"] === "number" && Math.abs(seen["determinate.ratio"] - 0.62) <= 0.01
				? []
				: [`determinate fill covers ${String(seen["determinate.ratio"])} of its track, expected 0.62`]),
		],
	},
	{
		// U4: the label/value row sits above the track, and hideLabel renders no header row.
		name: "progress-label-above",
		route: `${BASE}/components/progress/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const head =
					[...document.querySelectorAll<HTMLElement>("#progress-label-above-demo .progress-head")].at(0) ?? null;
				const track = head ? (head.parentElement?.querySelector<HTMLElement>(".progress-track") ?? null) : null;
				// hideLabel bars live in their own "in a table cell" section.
				const hidden = document.querySelector<HTMLElement>("#progress-table-cell-demo .progress");
				return {
					labelAboveTrack:
						head && track ? head.getBoundingClientRect().bottom <= track.getBoundingClientRect().top + 0.5 : null,
					hideLabelHasHead: hidden ? hidden.querySelector(".progress-head") !== null : null,
				};
			}),
		failures: (seen) => [
			...expectEqual("the header row's bottom sits above the track's top", seen.labelAboveTrack, true),
			...expectEqual("the hideLabel bar renders no header row", seen.hideLabelHasHead, false),
		],
	},
	{
		// U5: on a coarse pointer the labelled radio row's centre and 3px-inset corners resolve to
		// the row, and its (and the box's) visual rects match a fine-pointer run.
		name: "radio-group-touch",
		route: `${BASE}/components/radio-group/`,
		viewport: MOBILE,
		touch: true,
		compareFine: true,
		measure: async (page) => {
			await page.locator("#radio-group-vertical-demo").scrollIntoViewIfNeeded();
			const sel = "#radio-group-vertical-demo .radio";
			const rect = await page.evaluate(() => {
				const row = document.querySelector<HTMLElement>("#radio-group-vertical-demo .radio");
				if (!row) return null;
				const box = row.getBoundingClientRect();
				return {
					x: box.x,
					y: box.y,
					w: box.width,
					h: box.height,
					hasDescription: row.querySelector(".radio-description") !== null,
				};
			});
			const seen: Record<string, unknown> = { found: rect !== null };
			if (rect) {
				seen.rowHasDescription = rect.hasDescription;
				const inset = 3;
				const probes: Array<[string, number, number]> = [
					["centre", rect.x + rect.w / 2, rect.y + rect.h / 2],
					["topLeft", rect.x + inset, rect.y + inset],
					["topRight", rect.x + rect.w - inset, rect.y + inset],
					["bottomLeft", rect.x + inset, rect.y + rect.h - inset],
					["bottomRight", rect.x + rect.w - inset, rect.y + rect.h - inset],
				];
				for (const [key, probeX, probeY] of probes) {
					seen[`row.${key}`] = await hits(page, sel, probeX, probeY);
				}
			}
			seen.rects = await page.evaluate(() =>
				[
					...document.querySelectorAll<HTMLElement>(
						"#radio-group-vertical-demo .radio, #radio-group-vertical-demo .radio-box",
					),
				]
					.map((el) => el.getBoundingClientRect())
					.filter((box) => box.width > 0 && box.height > 0)
					.map((box) => [box.width, box.height]),
			);
			return seen;
		},
		failures: (seen, fine) => [
			...hitExpectations(seen, {
				found: true,
				rowHasDescription: true,
				"row.centre": true,
				"row.topLeft": true,
				"row.topRight": true,
				"row.bottomLeft": true,
				"row.bottomRight": true,
			}),
			...rectDrift(seen, fine),
		],
	},
	{
		// U5 axis rules: the gap between two radio rows (vertical) and two radio columns
		// (horizontal) never resolves to a neighbouring .radio.
		name: "tap-no-steal-radio-group",
		route: `${BASE}/components/radio-group/`,
		viewport: MOBILE,
		touch: true,
		measure: async (page) => {
			await page.locator("#radio-group-vertical-demo").scrollIntoViewIfNeeded();
			return page.evaluate(() => {
				const cases: Array<[string, string, "block" | "inline"]> = [
					["verticalGapHitsRadio", "#radio-group-vertical-demo", "block"],
					["horizontalGapHitsRadio", "#radio-group-horizontal-demo", "inline"],
				];
				const results: Record<string, boolean | null> = {};
				for (const [key, sectionSel, axis] of cases) {
					const rows = [...document.querySelectorAll<HTMLElement>(`${sectionSel} .radio:not(.radio-disabled)`)];
					const first = rows.at(0);
					const second = rows.at(1);
					if (!first || !second) {
						results[key] = null;
						continue;
					}
					const a = first.getBoundingClientRect();
					const b = second.getBoundingClientRect();
					const midX = axis === "block" ? a.x + a.width / 2 : (a.right + b.left) / 2;
					const midY = axis === "block" ? (a.bottom + b.top) / 2 : a.y + a.height / 2;
					const top = document.elementFromPoint(midX, midY);
					results[key] =
						top !== null &&
						[...document.querySelectorAll(`${sectionSel} .radio`)].some(
							(radio) => radio === top || radio.contains(top),
						);
				}
				return results;
			});
		},
		failures: (seen) => [
			...expectEqual("the vertical gap midpoint resolves to no radio", seen.verticalGapHitsRadio, false),
			...expectEqual("the horizontal gap midpoint resolves to no radio", seen.horizontalGapHitsRadio, false),
		],
	},
	{
		// U6: the slider input box is 1.25rem high on coarse pointers too (a can't-extend control:
		// no tap extension, and the rects match a fine-pointer run).
		name: "slider-box-height",
		route: `${BASE}/components/slider/`,
		viewport: MOBILE,
		touch: true,
		compareFine: true,
		measure: (page) =>
			page.evaluate(() => ({
				scrollHeight: document.documentElement.scrollHeight,
				rects: [
					...document.querySelectorAll<HTMLElement>(
						"#slider-single-demo .slider-input, #slider-range-demo .slider-input",
					),
				]
					.map((el) => el.getBoundingClientRect())
					.map((box) => [box.width, box.height]),
			})),
		failures: (seen, fine) => {
			const pairs = rectPairs(seen);
			return [
				...expectEqual("three slider inputs (single + two range thumbs)", pairs.length, 3),
				...(pairs.every((pair) => Math.abs(pair[1] - 20) <= 0.5)
					? []
					: [
							`slider input heights are ${JSON.stringify(pairs.map((pair) => pair[1]))}, expected 20px (1.25rem) on coarse pointers`,
						]),
				...rectDrift(seen, fine),
			];
		},
	},
	{
		// U6: both thumbs stay draggable and never cross — the start thumb stops at the end
		// (respecting the demo's minGap of 10), by drag and by keyboard End.
		name: "slider-range-thumbs",
		route: `${BASE}/components/slider/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const read = () =>
				page.evaluate(() => ({
					start: Number(
						document.querySelector<HTMLInputElement>('#slider-range-demo input[aria-label="price minimum"]')?.value ??
							"NaN",
					),
					end: Number(
						document.querySelector<HTMLInputElement>('#slider-range-demo input[aria-label="price maximum"]')?.value ??
							"NaN",
					),
				}));
			await page.locator("#slider-range-demo .slider-zone").scrollIntoViewIfNeeded();
			const zone = await page.evaluate(() => {
				const el = document.querySelector<HTMLElement>("#slider-range-demo .slider-zone");
				if (!el) return null;
				const box = el.getBoundingClientRect();
				return { x: box.x, y: box.y, w: box.width, h: box.height };
			});
			if (!zone) return { found: false };
			const initial = await read();
			// The thumb is 14px wide; its centre is fraction * (track width − thumb) + thumb / 2 in.
			const thumbX = zone.x + 7 + (initial.start / 100) * (zone.w - 14);
			const thumbY = zone.y + zone.h / 2;
			await page.mouse.move(thumbX, thumbY);
			await page.mouse.down();
			const samples: Array<{ start: number; end: number }> = [];
			for (const step of [0.5, 0.85, 1]) {
				await page.mouse.move(zone.x + zone.w * step, thumbY, { steps: 5 });
				samples.push(await read());
			}
			await page.mouse.up();
			const afterDrag = await read();
			await page.locator('#slider-range-demo input[aria-label="price minimum"]').focus();
			await page.keyboard.press("End");
			const afterKey = await read();
			return {
				found: true,
				"initial.start": initial.start,
				"initial.end": initial.end,
				"samples.start": samples.map((sample) => sample.start),
				"samples.end": samples.map((sample) => sample.end),
				"drag.start": afterDrag.start,
				"drag.end": afterDrag.end,
				"key.start": afterKey.start,
				"key.end": afterKey.end,
			};
		},
		failures: (seen) => {
			if (seen.found !== true) return ["no #slider-range-demo .slider-zone"];
			const starts = [
				Number(seen["initial.start"]),
				...(Array.isArray(seen["samples.start"]) ? (seen["samples.start"] as number[]) : []),
				Number(seen["drag.start"]),
				Number(seen["key.start"]),
			];
			const ends = [
				Number(seen["initial.end"]),
				...(Array.isArray(seen["samples.end"]) ? (seen["samples.end"] as number[]) : []),
				Number(seen["drag.end"]),
				Number(seen["key.end"]),
			];
			const crossing = starts.findIndex((start, index) => start > (ends.at(index) ?? Infinity));
			const dragGap = Number(seen["drag.end"]) - Number(seen["drag.start"]);
			return [
				...expectEqual("the range demo renders", seen.found, true),
				...(crossing === -1 ? [] : [`the start thumb crossed the end thumb at sample ${String(crossing)}`]),
				...(Number(seen["drag.start"]) > Number(seen["initial.start"])
					? []
					: [
							`the dragged start thumb never moved (${String(seen["drag.start"])} vs ${String(seen["initial.start"])})`,
						]),
				...(dragGap >= 10 ? [] : [`the dragged start thumb ignores the minGap (end − start is ${String(dragGap)})`]),
				...expectEqual("keyboard End parks the start thumb at the gap too", seen["key.start"], seen["drag.start"]),
			];
		},
	},
	{
		// U7: each AccordionItem trigger sits inside a heading (h3 by default) and exposes aria-expanded.
		name: "accordion-heading",
		route: `${BASE}/components/accordion/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const accordion = document.querySelector<HTMLElement>(".demo-preview .accordion");
				const trigger = accordion?.querySelector<HTMLElement>(".collapsible-trigger") ?? null;
				const heading = trigger?.closest("h2, h3, h4, h5, h6") ?? null;
				return {
					found: accordion !== null && trigger !== null,
					headingTag: heading ? heading.tagName : null,
					headingContains: heading !== null && trigger !== null && heading.contains(trigger),
					ariaExpanded: trigger?.hasAttribute("aria-expanded") ?? null,
				};
			}),
		failures: (seen) => [
			...expectEqual("an accordion with a trigger renders", seen.found, true),
			...expectEqual("the first trigger sits inside an h3", seen.headingTag, "H3"),
			...expectEqual("the heading wraps the trigger", seen.headingContains, true),
			...expectEqual("the trigger exposes aria-expanded", seen.ariaExpanded, true),
		],
	},
	{
		// U8 side sheets: full-height, square-cornered, capped at min(28rem, 100vw), flush with
		// their logical edge (≤3px).
		name: "modal-side-end",
		route: `${BASE}/components/modal/`,
		viewport: DESKTOP,
		prepare: openSideSheet("end"),
		measure: sideSheetMeasure,
		failures: (seen) => sideSheetFailures(seen, "end"),
	},
	{
		// U8, mirrored to the inline-start edge.
		name: "modal-side-start",
		route: `${BASE}/components/modal/`,
		viewport: DESKTOP,
		prepare: openSideSheet("start"),
		measure: sideSheetMeasure,
		failures: (seen) => sideSheetFailures(seen, "start"),
	},
	{
		// Side sheets stay full-height edge sheets at phone width too.
		name: "modal-end-390",
		route: `${BASE}/components/modal/`,
		viewport: MOBILE,
		prepare: openSideSheet("end"),
		measure: sideSheetMeasure,
		failures: (seen) => sideSheetFailures(seen, "end"),
	},
	{
		// U8: focus lands on the Cancel button (the safe path), inside the alertdialog.
		name: "alert-dialog-initial-focus",
		route: `${BASE}/components/alert-dialog/`,
		viewport: DESKTOP,
		prepare: openAlertDialog,
		measure: async (page) => {
			await settle(page);
			return page.evaluate(() => {
				const dialog = document.querySelector("dialog[open][role='alertdialog']");
				const active = document.activeElement;
				return {
					open: dialog !== null,
					role: dialog?.getAttribute("role") ?? null,
					focusText: active?.textContent ?? null,
					focusInDialog: dialog !== null && active !== null && dialog.contains(active),
				};
			});
		},
		failures: (seen) => [
			...expectEqual("the alert dialog is open", seen.open, true),
			...expectEqual("the dialog is an alertdialog", seen.role, "alertdialog"),
			...expectEqual("focus lands on the Cancel button", seen.focusText, "Cancel"),
			...expectEqual("focus is inside the dialog", seen.focusInDialog, true),
		],
	},
	{
		// U8: the scrim never closes it; Escape cancels and focus returns to the opener.
		name: "alert-dialog-escape",
		route: `${BASE}/components/alert-dialog/`,
		viewport: DESKTOP,
		prepare: openAlertDialog,
		measure: async (page) => {
			await settle(page);
			await page.locator(".overlay").click({ position: { x: 8, y: 8 } });
			await settle(page);
			const afterScrim = await page.evaluate(() => document.querySelector("dialog[open][role='alertdialog']") !== null);
			await page.keyboard.press("Escape");
			await settle(page);
			const afterEscape = await page.evaluate(() => ({
				dialog: document.querySelector("dialog[open][role='alertdialog']") !== null,
				focusText: document.activeElement?.textContent ?? null,
			}));
			return {
				dialogAfterScrim: afterScrim,
				dialogAfterEscape: afterEscape.dialog,
				focusText: afterEscape.focusText,
			};
		},
		failures: (seen) => [
			...expectEqual("the scrim click did not close the dialog", seen.dialogAfterScrim, true),
			...expectEqual("Escape closed the dialog", seen.dialogAfterEscape, false),
			...expectEqual("focus returned to the opener", seen.focusText, "delete project"),
		],
	},
	{
		// U8: a call that lands while a dialog is active queues behind it; confirming the first
		// reveals the second; there is never more than one dialog on the stack.
		name: "alert-dialog-queue",
		route: `${BASE}/components/alert-dialog/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const section = page.locator("#alert-dialog-imperative-demo");
			await section.scrollIntoViewIfNeeded();
			await section.getByRole("button", { name: "ask to deploy" }).click();
			const dialog = page.locator("dialog[open][role='alertdialog']");
			await dialog.waitFor({ state: "visible" });
			const firstTitle = await page.evaluate(
				() => document.querySelector("dialog[open][role='alertdialog'] .modal-title")?.textContent ?? null,
			);
			// The scrim covers the page, so the second opener is activated programmatically —
			// the same race a real caller hits when two confirmDialog()s land back to back.
			await page.evaluate(() => {
				const button = [...document.querySelectorAll<HTMLButtonElement>("#alert-dialog-imperative-demo button")].find(
					(el) => el.textContent.trim() === "queue two dialogs",
				);
				button?.click();
			});
			await settle(page);
			const [stacked, titleAfterQueue] = await Promise.all([
				page.evaluate(() => document.querySelectorAll("dialog[open][role='alertdialog']").length),
				page.evaluate(
					() => document.querySelector("dialog[open][role='alertdialog'] .modal-title")?.textContent ?? null,
				),
			]);
			await dialog.getByRole("button", { name: "Confirm" }).click();
			await settle(page);
			const [secondTitle, countAfterConfirm] = await Promise.all([
				page.evaluate(
					() => document.querySelector("dialog[open][role='alertdialog'] .modal-title")?.textContent ?? null,
				),
				page.evaluate(() => document.querySelectorAll("dialog[open][role='alertdialog']").length),
			]);
			return {
				firstTitle,
				stacked,
				titleAfterQueue,
				secondTitle,
				countAfterConfirm,
			};
		},
		failures: (seen) => [
			...expectEqual("the first dialog asks to deploy", seen.firstTitle, "Deploy to production?"),
			...expectEqual("queueing does not stack a second dialog", seen.stacked, 1),
			...expectEqual("the queued call keeps the first dialog in front", seen.titleAfterQueue, "Deploy to production?"),
			...expectEqual("confirming the first reveals the second", seen.secondTitle, "Queue a second dialog"),
			...expectEqual("still exactly one dialog after the handoff", seen.countAfterConfirm, 1),
		],
	},
	{
		// U12: the file demos keep the single-line row geometry (no bodies; guides span the row;
		// elbows on the header line) — rails on chevron rows span the full 30px, expected.
		name: "tree-file-unchanged",
		route: `${BASE}/components/tree/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const sections = [...document.querySelectorAll<HTMLElement>(".demo-preview .demo-section")].filter(
					(el) => el.dataset.demo !== "thread",
				);
				const mains = sections.flatMap((section) => [...section.querySelectorAll<HTMLElement>(".tree-main")]);
				const guides = mains.map((main) => {
					const guidesEl = main.querySelector<HTMLElement>(".tree-guides");
					const line = main.querySelector<HTMLElement>(".tree-line");
					return {
						hasToggle: main.classList.contains("has-toggle"),
						guides: guidesEl ? guidesEl.getBoundingClientRect().height : null,
						line: line ? line.getBoundingClientRect().height : null,
					};
				});
				const widths = sections.flatMap((section) =>
					[...section.querySelectorAll<HTMLElement>(".tree-guide-line, .tree-guide-empty")].map(
						(el) => el.getBoundingClientRect().width,
					),
				);
				return {
					rows: mains.length,
					bodies: mains.filter((main) => main.querySelector(".tree-body") !== null).length,
					guides,
					widths,
				};
			}),
		failures: (seen) => {
			const guides = (Array.isArray(seen.guides) ? seen.guides : []) as Array<{
				hasToggle: boolean;
				guides: number | null;
				line: number | null;
			}>;
			const widths = Array.isArray(seen.widths) ? seen.widths : [];
			return [
				...expectEqual("rows render in the file demos", Number(seen.rows) > 0, true),
				...expectEqual("no file-demo row renders a body", Number(seen.bodies), 0),
				...guides.flatMap((entry, index) => {
					const expected = entry.hasToggle ? 30 : 24;
					const label = `row ${String(index)} (${entry.hasToggle ? "chevron" : "plain"})`;
					return [
						// A plain row holding a 30px action button is as tall as that button: its rails span it.
						...(entry.guides !== null && entry.guides >= expected - 1
							? []
							: [`${label}: .tree-guides height is ${String(entry.guides)}px, expected at least ${String(expected)}`]),
						...(entry.line !== null && entry.guides !== null && Math.abs(entry.line - entry.guides) <= 1
							? []
							: [`${label}: .tree-line height ${String(entry.line)} != .tree-guides height ${String(entry.guides)}`]),
					];
				}),
				...(widths.every((width) => Math.abs(Number(width) - 20) <= 0.5)
					? []
					: [`guide rail widths are ${JSON.stringify(widths)}, expected 20px`]),
			];
		},
	},
	{
		// U12: in the threaded demo the rails run through every tall row (guides == .tree-main ==
		// line + body), the elbow stays on the header line (15px on chevron rows), collapsed
		// bodies show the hidden-replies note, and body links hit-test to themselves.
		name: "tree-thread-rails-continuous",
		route: `${BASE}/components/tree/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const section = document.querySelector<HTMLElement>('[data-demo="thread"]');
				if (!section) return { found: false };
				const mains = [...section.querySelectorAll<HTMLElement>(".tree-main")];
				const rows = mains
					.filter((main) => main.querySelector(".tree-body") !== null)
					.map((main) => {
						const guidesEl = main.querySelector<HTMLElement>(".tree-guides");
						const line = main.querySelector<HTMLElement>(".tree-line");
						const body = main.querySelector<HTMLElement>(".tree-body");
						const corner = main.querySelector<HTMLElement>(".tree-guide-corner");
						return {
							hasToggle: main.classList.contains("has-toggle"),
							guides: guidesEl ? guidesEl.getBoundingClientRect().height : null,
							line: line ? line.getBoundingClientRect().height : null,
							body: body ? body.getBoundingClientRect().height : null,
							main: main.getBoundingClientRect().height,
							cornerTop: corner ? Number.parseFloat(getComputedStyle(corner, "::after").top) : null,
						};
					});
				const hidden = [...section.querySelectorAll<HTMLElement>(".tree-thread-hidden")].map((el) =>
					el.textContent.trim(),
				);
				const links = [...section.querySelectorAll<HTMLAnchorElement>(".tree-body a")].map((link) => {
					// elementFromPoint is null off-screen, so bring each link into the viewport first.
					link.scrollIntoView({ block: "center" });
					const box = link.getBoundingClientRect();
					const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
					return top !== null && (top === link || link.contains(top));
				});
				return { found: true, rows, hidden, links };
			}),
		failures: (seen) => {
			if (seen.found !== true) return ["no [data-demo='thread'] section on the tree page"];
			const rows = (Array.isArray(seen.rows) ? seen.rows : []) as Array<{
				hasToggle: boolean;
				guides: number | null;
				line: number | null;
				body: number | null;
				main: number;
				cornerTop: number | null;
			}>;
			const links = Array.isArray(seen.links) ? seen.links : [];
			return [
				...expectEqual("body rows render in the thread demo", rows.length > 0, true),
				...rows.flatMap((row, index) => {
					const label = `thread row ${String(index)}`;
					const guides = Number(row.guides);
					const elbowMissing = row.hasToggle && row.cornerTop !== null && Math.abs(row.cornerTop - 15) > 0.5;
					return [
						...(guides >= Number(row.line) + Number(row.body) - 1
							? []
							: [`${label}: guides ${String(row.guides)} < line ${String(row.line)} + body ${String(row.body)}`]),
						...(Math.abs(guides - row.main) <= 1
							? []
							: [`${label}: guides ${String(row.guides)} != .tree-main height ${String(row.main)}`]),
						...(elbowMissing
							? [`${label}: corner ::after top is ${String(row.cornerTop)}, expected 15px (header-line centre)`]
							: []),
					];
				}),
				...expectEqual("the collapsed rollback node shows its hidden replies", seen.hidden, ["2 replies hidden"]),
				...expectEqual(
					"every body link hit-tests to itself",
					links,
					links.map(() => true),
				),
			];
		},
	},
	// --- phase 2 registrations (U13–U18) -----------------------------------------

	{
		// U13 (4:D): 32px cells in a 224px grid; the today marker is an inset 1px ring in
		// --fg-faint, outside-month days are faint and the selected cell carries the active tint.
		name: "calendar-cells",
		route: `${BASE}/components/date-picker/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const [faint, tint] = await Promise.all([
				probeColor(page, "var(--fg-faint)"),
				probeColor(page, "var(--primary-tint-active)"),
			]);
			await page.locator("#calendar-demo").scrollIntoViewIfNeeded();
			const seen = await page.evaluate(() => {
				const scope = "#calendar-demo";
				const shadowProbe = document.createElement("span");
				shadowProbe.style.boxShadow = "inset 0 0 0 1px var(--fg-faint)";
				document.body.append(shadowProbe);
				const ring = getComputedStyle(shadowProbe).boxShadow;
				shadowProbe.remove();
				const read = (selector: string) => {
					const el = document.querySelector<HTMLElement>(`${scope} ${selector}`);
					if (!el) return null;
					const box = el.getBoundingClientRect();
					const style = getComputedStyle(el);
					return {
						w: box.width,
						h: box.height,
						shadow: style.boxShadow,
						bg: style.backgroundColor,
						colour: style.color,
					};
				};
				return {
					week: read(".calendar-week"),
					cell: read(".calendar-cell"),
					today: read(".calendar-day.today"),
					selected: read('.calendar-cell[aria-selected="true"] .calendar-day'),
					out: read(".calendar-day.out"),
					ring,
				};
			});
			return {
				faint,
				tint,
				"week.w": seen.week?.w ?? null,
				"cell.w": seen.cell?.w ?? null,
				"cell.h": seen.cell?.h ?? null,
				"today.shadow": seen.today?.shadow ?? null,
				"selected.bg": seen.selected?.bg ?? null,
				"out.colour": seen.out?.colour ?? null,
				ring: seen.ring,
			};
		},
		failures: (seen) => [
			...offByOne("calendar week width", seen["week.w"], 224),
			...offByOne("calendar cell width", seen["cell.w"], 32),
			...offByOne("calendar cell height", seen["cell.h"], 32),
			...expectEqual("today's inset ring is 1px --fg-faint", seen["today.shadow"], seen.ring),
			...expectEqual("selected cell background is --primary-tint-active", seen["selected.bg"], seen.tint),
			...expectEqual("outside-month day colour is --fg-faint", seen["out.colour"], seen.faint),
		],
	},
	{
		// U13 (4:D): only the month's own weeks — December 2026 renders 5 rows, February 2027 4
		// and August 2027 6 (the paging demo's stated pair), paged with the real head buttons.
		name: "calendar-rows",
		route: `${BASE}/components/date-picker/`,
		viewport: DESKTOP,
		measure: async (page) => {
			await page.locator("#calendar-demo").scrollIntoViewIfNeeded();
			const december = await calendarState(page, "#calendar-demo");
			await pageMonths(page, "#calendar-demo", 2);
			const february = await calendarState(page, "#calendar-demo");
			await pageMonths(page, "#calendar-demo", 6);
			const august = await calendarState(page, "#calendar-demo");
			return {
				"december.weeks": december.weeks,
				"december.title": december.title,
				"february.weeks": february.weeks,
				"february.title": february.title,
				"august.weeks": august.weeks,
				"august.title": august.title,
			};
		},
		failures: (seen) => [
			...expectEqual("December 2026 renders 5 week rows", seen["december.weeks"], 5),
			...expectEqual("December 2026 title", seen["december.title"], "December 2026"),
			...expectEqual("February 2027 renders 4 week rows", seen["february.weeks"], 4),
			...expectEqual("February 2027 title", seen["february.title"], "February 2027"),
			...expectEqual("August 2027 renders 6 week rows", seen["august.weeks"], 6),
			...expectEqual("August 2027 title", seen["august.title"], "August 2027"),
		],
	},
	{
		// U13 (4:D): the 7×2rem grid fits a 390px phone without widening the page.
		name: "calendar-390",
		route: `${BASE}/components/date-picker/`,
		viewport: MOBILE,
		measure: (page) =>
			page.evaluate(() => {
				const week = document.querySelector<HTMLElement>("#calendar-demo .calendar-week");
				return {
					weekWidth: week ? week.getBoundingClientRect().width : null,
					scrollWidth: document.documentElement.scrollWidth,
				};
			}),
		failures: (seen) => [
			...offByOne("calendar week width at 390px", seen.weekWidth, 224),
			...(Number(seen.scrollWidth) <= 390 ? [] : [`page is ${String(seen.scrollWidth)}px wide at a 390px viewport`]),
		],
	},
	{
		// U13: opened with the trigger near the viewport bottom, the panel flips above it.
		name: "date-picker-flip",
		route: `${BASE}/components/date-picker/`,
		viewport: DESKTOP,
		prepare: openDatePickerAtBottom,
		measure: async (page) => {
			await settle(page);
			return page.evaluate(() => {
				const panel = document.querySelector<HTMLElement>("#date-picker-paging-demo .date-picker-panel");
				const trigger = document.querySelector<HTMLElement>("#date-picker-paging-demo .date-picker-trigger");
				if (!panel || !trigger) return { found: false, side: null, flipped: false, inside: false };
				const panelBox = panel.getBoundingClientRect();
				const triggerBox = trigger.getBoundingClientRect();
				return {
					found: true,
					side: panel.dataset.side ?? null,
					flipped: panelBox.bottom <= triggerBox.top,
					inside:
						panelBox.left >= 0 &&
						panelBox.top >= 0 &&
						panelBox.right <= window.innerWidth &&
						panelBox.bottom <= window.innerHeight,
				};
			});
		},
		failures: (seen) => [
			...expectEqual("the panel opened", seen.found, true),
			...expectEqual("the panel flipped above the trigger", seen.side, "top"),
			...expectEqual("the panel bottom sits at or above the trigger top", seen.flipped, true),
			...expectEqual("the panel is inside the viewport", seen.inside, true),
		],
	},
	{
		// U13 (4:D): paging from a 4-row month to a 6-row one grows the panel upward but never
		// flips it back under the pointer (keepSide), and it stays inside the viewport.
		name: "date-picker-paging-keeps-side",
		route: `${BASE}/components/date-picker/`,
		viewport: DESKTOP,
		prepare: openDatePickerAtBottom,
		measure: async (page) => {
			const scope = "#date-picker-paging-demo .date-picker-panel";
			await pageMonths(page, scope, 2);
			await settle(page);
			const four = await calendarState(page, scope);
			await pageMonths(page, scope, 6);
			await settle(page);
			const six = await calendarState(page, scope);
			const inside = await page.evaluate((sel) => {
				const panel = document.querySelector<HTMLElement>(sel);
				if (!panel) return false;
				const box = panel.getBoundingClientRect();
				return box.left >= 0 && box.top >= 0 && box.right <= window.innerWidth && box.bottom <= window.innerHeight;
			}, scope);
			return {
				"four.weeks": four.weeks,
				"four.title": four.title,
				"four.side": four.side,
				"six.weeks": six.weeks,
				"six.title": six.title,
				"six.side": six.side,
				inside,
			};
		},
		failures: (seen) => [
			...expectEqual("February 2027 renders 4 week rows", seen["four.weeks"], 4),
			...expectEqual("February 2027 title", seen["four.title"], "February 2027"),
			...expectEqual("the 4-row panel opened on top", seen["four.side"], "top"),
			...expectEqual("August 2027 renders 6 week rows", seen["six.weeks"], 6),
			...expectEqual("August 2027 title", seen["six.title"], "August 2027"),
			...expectEqual("the 6-row panel keeps the top side", seen["six.side"], "top"),
			...expectEqual("the taller panel stays inside the viewport", seen.inside, true),
		],
	},
	{
		// U13: Escape inside a DatePicker panel inside a Modal closes only the panel (focus back
		// on the trigger); the second Escape closes the Modal.
		name: "date-picker-in-modal",
		route: `${BASE}/components/date-picker/`,
		viewport: DESKTOP,
		prepare: openDatePickerModal,
		measure: async (page) => {
			await settle(page);
			await page.keyboard.press("Escape");
			await settle(page);
			const first = await page.evaluate(() => ({
				panel: document.querySelector("dialog[open] .date-picker-panel") !== null,
				dialog: document.querySelector("dialog[open]") !== null,
				focusLabel: document.activeElement?.getAttribute("aria-label") ?? null,
			}));
			await page.keyboard.press("Escape");
			await settle(page);
			const second = await page.evaluate(() => document.querySelector("dialog[open]") !== null);
			return {
				panelAfterFirst: first.panel,
				dialogAfterFirst: first.dialog,
				focusLabel: first.focusLabel,
				dialogAfterSecond: second,
			};
		},
		failures: (seen) => [
			...expectEqual("the first Escape closed the panel", seen.panelAfterFirst, false),
			...expectEqual("the first Escape kept the dialog open", seen.dialogAfterFirst, true),
			...expectEqual("focus returned to the calendar trigger", seen.focusLabel, "Open calendar"),
			...expectEqual("the second Escape closed the dialog", seen.dialogAfterSecond, false),
		],
	},
	{
		// U14 (3:B): the trailing −/+ pair is 28px wide and full-height, focus-within turns the
		// field edge --accent, Increase steps the value and Decrease disables at the min.
		name: "number-input-steppers",
		route: `${BASE}/components/number-input/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const accent = await probeColor(page, "var(--accent)");
			const section = page.locator('.demo-section[data-demo="steppers"]');
			await section.scrollIntoViewIfNeeded();
			// Since 3.1 the error marker sits on the inner .number-input-box, so the exclusion must
			// look there; on the wrapper it stopped filtering the error demo ("Increase" ×2).
			const scope =
				'.demo-section[data-demo="steppers"] .number-input:has(.number-input-box:not(.number-input-error)):not(:has(.number-input-field:disabled))';
			const read = () =>
				page.evaluate((sel) => {
					const root = document.querySelector<HTMLElement>(sel);
					const box = root?.querySelector<HTMLElement>(".number-input-box") ?? null;
					const field = root?.querySelector<HTMLInputElement>(".number-input-field") ?? null;
					const buttons = [...(root?.querySelectorAll<HTMLButtonElement>(".number-input-steppers .btn") ?? [])];
					return {
						valuenow: field?.getAttribute("aria-valuenow") ?? null,
						value: field?.value ?? null,
						buttonCount: buttons.length,
						buttonWidth: buttons.at(0)?.getBoundingClientRect().width ?? null,
						buttonHeight: buttons.at(0)?.getBoundingClientRect().height ?? null,
						fieldHeight: field?.getBoundingClientRect().height ?? null,
						border: box ? getComputedStyle(box).borderTopColor : null,
						decreaseDisabled: buttons.at(0)?.disabled ?? null,
					};
				}, scope);
			const initial = await read();
			await page.locator(scope).getByRole("button", { name: "Increase" }).click();
			const stepped = await read();
			const decrease = page.locator(scope).getByRole("button", { name: "Decrease" });
			await decrease.click();
			await decrease.click();
			await decrease.click();
			const atMin = await read();
			await page.locator(`${scope} .number-input-field`).focus();
			await settle(page);
			const focused = await read();
			return {
				accent,
				"initial.valuenow": initial.valuenow,
				"initial.buttonCount": initial.buttonCount,
				"initial.buttonWidth": initial.buttonWidth,
				"initial.buttonHeight": initial.buttonHeight,
				"initial.fieldHeight": initial.fieldHeight,
				"stepped.valuenow": stepped.valuenow,
				"stepped.value": stepped.value,
				"atMin.valuenow": atMin.valuenow,
				"atMin.decreaseDisabled": atMin.decreaseDisabled,
				"focused.border": focused.border,
			};
		},
		failures: (seen) => [
			...expectEqual("two stepper buttons", seen["initial.buttonCount"], 2),
			...offByOne("stepper button width", seen["initial.buttonWidth"], 28),
			...(seen["initial.buttonHeight"] !== null &&
			Math.abs(Number(seen["initial.buttonHeight"]) - Number(seen["initial.fieldHeight"])) <= 1
				? []
				: [
						`stepper button is ${String(seen["initial.buttonHeight"])}px tall in a ${String(seen["initial.fieldHeight"])}px field`,
					]),
			...expectEqual("the demo starts at 2", seen["initial.valuenow"], "2"),
			...expectEqual("Increase steps aria-valuenow to 3", seen["stepped.valuenow"], "3"),
			...expectEqual("Increase steps the displayed value to 3", seen["stepped.value"], "3"),
			...expectEqual("Decrease×3 reaches the min 0", seen["atMin.valuenow"], "0"),
			...expectEqual("Decrease is disabled at the min", seen["atMin.decreaseDisabled"], true),
			...expectEqual("focus-within border is --accent", seen["focused.border"], seen.accent),
		],
	},
	{
		// U14: under coarse pointers the steppers' bands never cover the field — a probe just
		// inside the field's right edge (and left of the first stepper) hits the input, the
		// buttons hit themselves and the seam stays on a stepper; rects match a fine-pointer run.
		name: "number-input-tap-no-steal",
		route: `${BASE}/components/number-input/`,
		viewport: MOBILE,
		touch: true,
		compareFine: true,
		measure: async (page) => {
			await page.locator('.demo-section[data-demo="steppers"]').scrollIntoViewIfNeeded();
			return page.evaluate(() => {
				// Same 3.1 scope fix as number-input-steppers: the error marker lives on the box.
				const root = document.querySelector<HTMLElement>(
					'.demo-section[data-demo="steppers"] .number-input:has(.number-input-box:not(.number-input-error))',
				);
				if (!root) return { found: false, scrollHeight: 0, rects: [], "hit.fieldRight": null };
				const field = root.querySelector<HTMLElement>(".number-input-field");
				const steppers = [...root.querySelectorAll<HTMLElement>(".number-input-steppers .btn")];
				root.scrollIntoView({ block: "center" });
				const box = root.getBoundingClientRect();
				const centreY = box.y + box.height / 2;
				const first = steppers.at(0);
				const second = steppers.at(1);
				const identity = (point_x: number, point_y: number): string => {
					const top = document.elementFromPoint(point_x, point_y);
					if (top === null) return "none";
					if (field && (top === field || field.contains(top))) return "field";
					if (first && (top === first || first.contains(top))) return "step0";
					if (second && (top === second || second.contains(top))) return "step1";
					return "other";
				};
				const hit: Record<string, string | null> = {
					"hit.fieldRight": field ? identity(field.getBoundingClientRect().right - 2, centreY) : null,
					"hit.nearStepper": first ? identity(first.getBoundingClientRect().left - 4, centreY) : null,
					"hit.step0": first
						? identity(first.getBoundingClientRect().left + first.getBoundingClientRect().width / 2, centreY)
						: null,
					"hit.step1": second
						? identity(second.getBoundingClientRect().left + second.getBoundingClientRect().width / 2, centreY)
						: null,
					"hit.seam":
						first && second
							? identity((first.getBoundingClientRect().right + second.getBoundingClientRect().left) / 2, centreY)
							: null,
				};
				const rects = [root, field, first, second]
					.filter((el): el is HTMLElement => el !== null)
					.map((el) => {
						const elBox = el.getBoundingClientRect();
						return [elBox.width, elBox.height];
					});
				return {
					found: true,
					scrollHeight: document.documentElement.scrollHeight,
					rects,
					...hit,
				};
			});
		},
		failures: (touch, fine) => [
			...expectEqual("the replicas field renders", touch.found, true),
			...expectEqual("2px inside the field's right edge hits the input", touch["hit.fieldRight"], "field"),
			...expectEqual("4px left of the first stepper still hits the input", touch["hit.nearStepper"], "field"),
			...expectEqual("the first stepper's centre hits itself", touch["hit.step0"], "step0"),
			...expectEqual("the second stepper's centre hits itself", touch["hit.step1"], "step1"),
			...(["step0", "step1"].includes(String(touch["hit.seam"]))
				? []
				: [`the stepper seam resolves to ${JSON.stringify(touch["hit.seam"])}, expected a stepper`]),
			...rectDrift(touch, fine),
		],
	},
	{
		// U15 (6:C): a Files dragenter boxes the row with a dashed --accent border over the hover
		// tint and swaps the hint, without moving the row's rect (dashed transparent at rest);
		// drop unboxes it and delivers the file.
		name: "file-drop-dragging",
		route: `${BASE}/components/file-drop/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const [accent, tint] = await Promise.all([
				probeColor(page, "var(--accent)"),
				probeColor(page, "var(--primary-tint-hover)"),
			]);
			await page.locator("#file-drop-demo").scrollIntoViewIfNeeded();
			const read = () =>
				page.evaluate(() => {
					const row = document.querySelector<HTMLElement>("#file-drop-demo .file-drop");
					if (!row) return null;
					const box = row.getBoundingClientRect();
					const style = getComputedStyle(row);
					return {
						w: box.width,
						h: box.height,
						dragging: row.hasAttribute("data-dragging"),
						borderColour: style.borderTopColor,
						borderStyle: style.borderTopStyle,
						bg: style.backgroundColor,
						hint: row.querySelector(".file-drop-hint")?.textContent ?? null,
						picked:
							document.querySelector<HTMLElement>("#file-drop-demo")?.textContent.includes("picked: demo.csv") ?? false,
					};
				});
			const atRest = await read();
			const entered = await dispatchFileDrag(page, "#file-drop-demo .file-drop", "dragenter");
			await settle(page);
			const dragging = await read();
			const dropped = await dispatchFileDrag(page, "#file-drop-demo .file-drop", "drop");
			await settle(page);
			const after = await read();
			return {
				accent,
				tint,
				entered,
				dropped,
				"rest.w": atRest?.w ?? null,
				"rest.h": atRest?.h ?? null,
				"rest.borderColour": atRest?.borderColour ?? null,
				"rest.hint": atRest?.hint ?? null,
				"drag.w": dragging?.w ?? null,
				"drag.h": dragging?.h ?? null,
				"drag.dragging": dragging?.dragging ?? null,
				"drag.borderColour": dragging?.borderColour ?? null,
				"drag.borderStyle": dragging?.borderStyle ?? null,
				"drag.bg": dragging?.bg ?? null,
				"drag.hint": dragging?.hint ?? null,
				"after.dragging": after?.dragging ?? null,
				"after.hint": after?.hint ?? null,
				"after.picked": after?.picked ?? null,
			};
		},
		failures: (seen) => [
			...expectEqual("the dragenter reached the row", seen.entered, true),
			...expectEqual("the drop reached the row", seen.dropped, true),
			...expectEqual("the resting hint is the file hint", seen["rest.hint"], "or drop .csv here · up to 10 MB"),
			...expectEqual("the resting border is transparent", seen["rest.borderColour"], "rgba(0, 0, 0, 0)"),
			...expectEqual("dragging sets data-dragging", seen["drag.dragging"], true),
			...expectEqual("dragging border is --accent", seen["drag.borderColour"], seen.accent),
			...expectEqual("dragging border stays dashed", seen["drag.borderStyle"], "dashed"),
			...expectEqual("dragging background is --primary-tint-hover", seen["drag.bg"], seen.tint),
			...expectEqual("dragging shows the drop hint", seen["drag.hint"], "release to import"),
			...(seen["rest.w"] !== null &&
			seen["rest.h"] !== null &&
			Math.abs(Number(seen["drag.w"]) - Number(seen["rest.w"])) <= 0.5 &&
			Math.abs(Number(seen["drag.h"]) - Number(seen["rest.h"])) <= 0.5
				? []
				: ["the row's rect changed between rest and dragging (layout shift)"]),
			...expectEqual("drop unboxes the row", seen["after.dragging"], false),
			...expectEqual("drop restores the file hint", seen["after.hint"], "or drop .csv here · up to 10 MB"),
			...expectEqual("drop delivers the file to onFiles", seen["after.picked"], true),
		],
	},
	{
		// U15 (6:C): focus lands on the visually-hidden input and the ring paints on the button
		// span — never on the row itself.
		name: "file-drop-focus",
		route: `${BASE}/components/file-drop/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const ring = await page.evaluate(() => {
				const probe = document.createElement("span");
				probe.style.boxShadow = "var(--focus-ring)";
				document.body.append(probe);
				const shadow = getComputedStyle(probe).boxShadow;
				probe.remove();
				return shadow;
			});
			await page.locator("#file-drop-demo").scrollIntoViewIfNeeded();
			await page.evaluate(() => document.querySelector<HTMLElement>("#file-drop-demo .file-drop-input")?.focus());
			await settle(page);
			const seen = await page.evaluate(() => {
				const input = document.querySelector<HTMLInputElement>("#file-drop-demo .file-drop-input");
				const button = document.querySelector<HTMLElement>("#file-drop-demo .file-drop-button");
				const row = document.querySelector<HTMLElement>("#file-drop-demo .file-drop");
				return {
					inputFocused: document.activeElement === input,
					buttonShadow: button ? getComputedStyle(button).boxShadow : null,
					rowShadow: row ? getComputedStyle(row).boxShadow : null,
					rowOutline: row ? getComputedStyle(row).outlineStyle : null,
				};
			});
			return {
				ring,
				"input.focused": seen.inputFocused,
				"button.shadow": seen.buttonShadow,
				"row.shadow": seen.rowShadow,
				"row.outline": seen.rowOutline,
			};
		},
		failures: (seen) => [
			...expectEqual("the hidden file input is focused", seen["input.focused"], true),
			...expectEqual("the ring paints on the button span", seen["button.shadow"], seen.ring),
			...expectEqual("the row itself gets no ring", seen["row.shadow"], "none"),
			...expectEqual("the row itself gets no outline", seen["row.outline"], "none"),
		],
	},
	{
		// U15 (Q1 = no): a Files dragenter on the body — outside the row — must not reveal the
		// row: no data-dragging, transparent border and the original hint (listeners live on the
		// label, there are no document-level drag listeners).
		name: "file-drop-no-window-reveal",
		route: `${BASE}/components/file-drop/`,
		viewport: DESKTOP,
		measure: async (page) => {
			await page.locator("#file-drop-demo").scrollIntoViewIfNeeded();
			const dispatched = await dispatchFileDrag(page, "body", "dragenter");
			await settle(page);
			const seen = await page.evaluate(() => {
				const row = document.querySelector<HTMLElement>("#file-drop-demo .file-drop");
				if (!row) return null;
				const style = getComputedStyle(row);
				return {
					dragging: row.hasAttribute("data-dragging"),
					borderColour: style.borderTopColor,
					hint: row.querySelector(".file-drop-hint")?.textContent ?? null,
				};
			});
			return {
				dispatched,
				"row.dragging": seen?.dragging ?? null,
				"row.borderColour": seen?.borderColour ?? null,
				"row.hint": seen?.hint ?? null,
			};
		},
		failures: (seen) => [
			...expectEqual("the body dragenter was dispatched", seen.dispatched, true),
			...expectEqual("the row stays unboxed", seen["row.dragging"], false),
			...expectEqual("the row border stays transparent", seen["row.borderColour"], "rgba(0, 0, 0, 0)"),
			...expectEqual("the hint is unchanged", seen["row.hint"], "or drop .csv here · up to 10 MB"),
		],
	},
	{
		// U16: right-click opens the menu at the pointer — a zero-size virtual anchor, so the
		// panel's left edge is the click x and its top sits one --space-xs gap below it.
		name: "context-menu-at-pointer",
		route: `${BASE}/components/context-menu/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const gap = await page.evaluate(() => {
				const probe = document.createElement("div");
				probe.style.width = "var(--space-xs)";
				document.body.append(probe);
				const width = Number.parseFloat(getComputedStyle(probe).width);
				probe.remove();
				return width;
			});
			await page.evaluate(() =>
				document.querySelector<HTMLElement>("#context-menu-pointer-demo")?.scrollIntoView({ block: "center" }),
			);
			const card = await page.evaluate(() => {
				const el = document.querySelector<HTMLElement>("#context-menu-pointer-demo .context-menu > div");
				if (!el) return null;
				const box = el.getBoundingClientRect();
				return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
			});
			if (!card) return { found: false };
			await page.mouse.click(card.x, card.y, { button: "right" });
			await page.locator("#context-menu-pointer-demo .dropdown-menu").waitFor({ state: "visible" });
			await settle(page);
			const placed = await page.evaluate(() => {
				const menu = document.querySelector<HTMLElement>("#context-menu-pointer-demo .dropdown-menu");
				if (!menu) return { found: false };
				const box = menu.getBoundingClientRect();
				return {
					found: true,
					count: document.querySelectorAll("#context-menu-pointer-demo .dropdown-menu").length,
					side: menu.dataset.side ?? null,
					left: box.left,
					top: box.top,
					inside: box.left >= 0 && box.top >= 0 && box.right <= window.innerWidth && box.bottom <= window.innerHeight,
				};
			});
			return { ...placed, point_x: card.x, point_y: card.y, gap };
		},
		failures: (seen) => [
			...expectEqual("the menu opened", seen.found, true),
			...expectEqual("exactly one menu", seen.count, 1),
			...expectEqual("the menu opened below the pointer", seen.side, "bottom"),
			...(seen.found === true && Math.abs(Number(seen.left) - Number(seen.point_x)) <= 4
				? []
				: [`menu left is ${String(seen.left)}, expected the click x ${String(seen.point_x)} (±4)`]),
			...(seen.found === true && Math.abs(Number(seen.top) - (Number(seen.point_y) + Number(seen.gap))) <= 2
				? []
				: [
						`menu top is ${String(seen.top)}, expected the click y + gap (${String(Number(seen.point_y) + Number(seen.gap))}) ±2`,
					]),
			...expectEqual("the menu is inside the viewport", seen.inside, true),
		],
	},
	{
		// U16: Escape inside a context menu inside a Modal closes only the menu; the second
		// Escape closes the Modal.
		name: "context-menu-in-modal",
		route: `${BASE}/components/context-menu/`,
		viewport: DESKTOP,
		prepare: openContextMenuModal,
		measure: async (page) => {
			await settle(page);
			await page.keyboard.press("Escape");
			await settle(page);
			const first = await page.evaluate(() => ({
				menu: document.querySelector("dialog[open] .dropdown-menu") !== null,
				dialog: document.querySelector("dialog[open]") !== null,
			}));
			await page.keyboard.press("Escape");
			await settle(page);
			const second = await page.evaluate(() => document.querySelector("dialog[open]") !== null);
			return { menuAfterFirst: first.menu, dialogAfterFirst: first.dialog, dialogAfterSecond: second };
		},
		failures: (seen) => [
			...expectEqual("the first Escape closed the menu", seen.menuAfterFirst, false),
			...expectEqual("the first Escape kept the dialog open", seen.dialogAfterFirst, true),
			...expectEqual("the second Escape closed the dialog", seen.dialogAfterSecond, false),
		],
	},
	{
		// U17: one tab stop; arrows move between entries, skip disabled ones and stay put on
		// Up/Down in horizontal mode (the Dropdown trigger keeps them); a text field keeps typed
		// arrows; an open menu's items never join the roving set.
		name: "toolbar-roving",
		route: `${BASE}/components/toolbar/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const roving = page.locator("#toolbar-roving-demo");
			await roving.scrollIntoViewIfNeeded();
			const active = () =>
				page.evaluate(() => {
					const el = document.activeElement;
					const label = el?.getAttribute("aria-label") ?? (el?.textContent ?? "").trim();
					return { label, tag: el?.tagName ?? null };
				});
			await roving.getByRole("button", { name: "zoom out" }).focus();
			const first = await active();
			await page.keyboard.press("ArrowRight");
			const afterRight = await active();
			await roving.getByRole("button", { name: "zoom out" }).focus();
			await page.keyboard.press("ArrowDown");
			const afterDown = await active();
			await roving.getByRole("button", { name: "more actions" }).focus();
			await page.keyboard.press("ArrowDown");
			await roving.locator(".dropdown-menu").waitFor({ state: "visible" });
			const menu = await page.evaluate(() => ({
				items: [...document.querySelectorAll<HTMLElement>("#toolbar-roving-demo [role='menuitem']")].map(
					(item) => item.tabIndex,
				),
			}));
			await page.keyboard.press("Escape");
			await roving.locator(".dropdown-menu").waitFor({ state: "hidden" });
			const vertical = page.locator("#toolbar-vertical-demo");
			await vertical.scrollIntoViewIfNeeded();
			await vertical.getByRole("button", { name: "move up" }).focus();
			await page.keyboard.press("ArrowDown");
			const skipped = await active();
			await vertical.getByRole("searchbox", { name: "search layers" }).focus();
			await page.keyboard.press("ArrowDown");
			const typed = await active();
			return {
				"first.label": first.label,
				"afterRight.label": afterRight.label,
				"afterDown.label": afterDown.label,
				"menu.tabIndexes": menu.items,
				"skipped.label": skipped.label,
				"typed.tag": typed.tag,
			};
		},
		failures: (seen) => [
			...expectEqual("the toolbar starts on zoom out", seen["first.label"], "zoom out"),
			...expectEqual("ArrowRight moves to zoom in", seen["afterRight.label"], "zoom in"),
			...expectEqual("ArrowDown stays put in a horizontal toolbar", seen["afterDown.label"], "zoom out"),
			...expectEqual("menu items never take the tab stop", seen["menu.tabIndexes"], [-1, -1, -1]),
			...expectEqual("ArrowDown skips the disabled move down", seen["skipped.label"], "rename"),
			...expectEqual("ArrowDown typed in the text field stays in the field", seen["typed.tag"], "INPUT"),
		],
	},
	{
		// U17: the touch demo's adjacent toolbar buttons never steal each other's taps.
		name: "tap-no-steal-toolbar",
		route: `${BASE}/components/toolbar/`,
		viewport: MOBILE,
		touch: true,
		measure: (page) => noSteal(page, "#toolbar-touch-demo .toolbar"),
		failures: (seen) => noStealFailures(seen, "toolbar"),
	},
	{
		// U18 (5:C): the 6px gutter bar is --bg-alt with --border-card edges at rest; keyboard
		// focus tints it and turns both edges --focus with no outline — the edges are the focus
		// indicator. Same on the block axis in vertical orientation.
		name: "splitter-gutter",
		route: `${BASE}/components/splitter/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const [bgAlt, tint, borderCard, focusColour] = await Promise.all([
				probeColor(page, "var(--bg-alt)"),
				probeColor(page, "var(--primary-tint-active)"),
				probeColor(page, "var(--border-card)"),
				probeColor(page, "var(--focus)"),
			]);
			const read = (scope: string) =>
				page.evaluate((sel) => {
					const gutter = document.querySelector<HTMLElement>(`${sel} .splitter-gutter`);
					if (!gutter) return null;
					const box = gutter.getBoundingClientRect();
					const style = getComputedStyle(gutter);
					return {
						w: box.width,
						h: box.height,
						bg: style.backgroundColor,
						inlineStart: style.borderLeftColor,
						inlineEnd: style.borderRightColor,
						blockStart: style.borderTopColor,
						blockEnd: style.borderBottomColor,
						inlineStyle: style.borderLeftStyle,
						blockStyle: style.borderTopStyle,
						outline: style.outlineStyle,
					};
				}, scope);
			const focusRead = async (scope: string) => {
				const gutter = page.locator(`${scope} .splitter-gutter`);
				await gutter.scrollIntoViewIfNeeded();
				await gutter.focus();
				await settle(page);
				const seen = await read(scope);
				await page.evaluate((sel) => document.querySelector<HTMLElement>(`${sel} .splitter-gutter`)?.blur(), scope);
				return seen;
			};
			const horizontal = await read("#splitter-horizontal-demo");
			const vertical = await read("#splitter-vertical-demo");
			const horizontalFocused = await focusRead("#splitter-horizontal-demo");
			const verticalFocused = await focusRead("#splitter-vertical-demo");
			return {
				bgAlt,
				tint,
				borderCard,
				focus: focusColour,
				"h.w": horizontal?.w ?? null,
				"h.bg": horizontal?.bg ?? null,
				"h.edge": horizontal?.inlineStart ?? null,
				"h.edgeEnd": horizontal?.inlineEnd ?? null,
				"h.blockStyle": horizontal?.blockStyle ?? null,
				"h.focused.bg": horizontalFocused?.bg ?? null,
				"h.focused.edge": horizontalFocused?.inlineStart ?? null,
				"h.focused.edgeEnd": horizontalFocused?.inlineEnd ?? null,
				"h.focused.outline": horizontalFocused?.outline ?? null,
				"v.h": vertical?.h ?? null,
				"v.bg": vertical?.bg ?? null,
				"v.edge": vertical?.blockStart ?? null,
				"v.edgeEnd": vertical?.blockEnd ?? null,
				"v.inlineStyle": vertical?.inlineStyle ?? null,
				"v.focused.bg": verticalFocused?.bg ?? null,
				"v.focused.edge": verticalFocused?.blockStart ?? null,
				"v.focused.edgeEnd": verticalFocused?.blockEnd ?? null,
			};
		},
		failures: (seen) => [
			...offByOne("horizontal gutter width", seen["h.w"], 6),
			...expectEqual("horizontal gutter background is --bg-alt", seen["h.bg"], seen.bgAlt),
			...expectEqual("horizontal gutter start edge is --border-card", seen["h.edge"], seen.borderCard),
			...expectEqual("horizontal gutter end edge is --border-card", seen["h.edgeEnd"], seen.borderCard),
			...expectEqual("horizontal gutter paints no block edge at rest", seen["h.blockStyle"], "none"),
			...expectEqual("focused horizontal gutter background is the tint", seen["h.focused.bg"], seen.tint),
			...expectEqual("focused horizontal gutter start edge is --focus", seen["h.focused.edge"], seen.focus),
			...expectEqual("focused horizontal gutter end edge is --focus", seen["h.focused.edgeEnd"], seen.focus),
			...expectEqual("the gutter shows no outline on focus", seen["h.focused.outline"], "none"),
			...offByOne("vertical gutter height", seen["v.h"], 6),
			...expectEqual("vertical gutter background is --bg-alt", seen["v.bg"], seen.bgAlt),
			...expectEqual("vertical gutter start edge is --border-card", seen["v.edge"], seen.borderCard),
			...expectEqual("vertical gutter end edge is --border-card", seen["v.edgeEnd"], seen.borderCard),
			...expectEqual("vertical gutter paints no inline edge at rest", seen["v.inlineStyle"], "none"),
			...expectEqual("focused vertical gutter background is the tint", seen["v.focused.bg"], seen.tint),
			...expectEqual("focused vertical gutter start edge is --focus", seen["v.focused.edge"], seen.focus),
			...expectEqual("focused vertical gutter end edge is --focus", seen["v.focused.edgeEnd"], seen.focus),
		],
	},
	{
		// U18: dragging the gutter by 100px moves the split by 100px of usable width — the 6px
		// gutter is excluded from the percentage (splitFromPointer).
		name: "splitter-drag",
		route: `${BASE}/components/splitter/`,
		viewport: DESKTOP,
		measure: async (page) => {
			await page.locator("#splitter-horizontal-demo").scrollIntoViewIfNeeded();
			const before = await page.evaluate(() => {
				const root = document.querySelector<HTMLElement>("#splitter-horizontal-demo .splitter");
				const gutter = document.querySelector<HTMLElement>("#splitter-horizontal-demo .splitter-gutter");
				if (!root || !gutter) return null;
				const rootBox = root.getBoundingClientRect();
				const gutterBox = gutter.getBoundingClientRect();
				return {
					rootLeft: rootBox.left,
					rootWidth: rootBox.width,
					split: Number.parseFloat(getComputedStyle(root).getPropertyValue("--split")) || null,
					gutterCentreX: gutterBox.left + gutterBox.width / 2,
					gutterCentreY: gutterBox.top + gutterBox.height / 2,
				};
			});
			if (!before) return { found: false };
			await page.mouse.move(before.gutterCentreX, before.gutterCentreY);
			await page.mouse.down();
			await page.mouse.move(before.gutterCentreX + 100, before.gutterCentreY, { steps: 8 });
			await page.mouse.up();
			await settle(page);
			const after = await page.evaluate(() => {
				const root = document.querySelector<HTMLElement>("#splitter-horizontal-demo .splitter");
				return {
					split: root ? Number.parseFloat(getComputedStyle(root).getPropertyValue("--split")) : null,
					valuenow: root?.querySelector(".splitter-gutter")?.getAttribute("aria-valuenow") ?? null,
				};
			});
			return {
				found: true,
				"before.split": before.split,
				rootLeft: before.rootLeft,
				rootWidth: before.rootWidth,
				gutterCentreX: before.gutterCentreX,
				"after.split": after.split,
				"after.valuenow": after.valuenow,
			};
		},
		failures: (seen) => {
			if (seen.found !== true) return ["no #splitter-horizontal-demo .splitter"];
			const expected =
				((Number(seen.gutterCentreX) + 100 - Number(seen.rootLeft)) / (Number(seen.rootWidth) - 6)) * 100;
			return [
				...expectEqual("the demo starts at 38%", seen["before.split"], 38),
				...(Number(seen["after.split"]) > Number(seen["before.split"])
					? []
					: [
							`dragging right did not grow the split (${String(seen["after.split"])} vs ${String(seen["before.split"])})`,
						]),
				...(Math.abs(Number(seen["after.split"]) - expected) <= 1
					? []
					: [
							`the split after a 100px drag is ${String(seen["after.split"])}, expected ${String(expected)} (±1, gutter excluded)`,
						]),
			];
		},
	},
	{
		// U18 (5:C): under coarse pointers the gutter's invisible band spans ~19px into each pane
		// across the gutter axis only — 18px either side of its centre hits the gutter, which on
		// fine pointers resolves to the pane; the visual rects match a fine run.
		name: "splitter-touch",
		route: `${BASE}/components/splitter/`,
		viewport: MOBILE,
		touch: true,
		compareFine: true,
		measure: async (page) => {
			await page.locator("#splitter-horizontal-demo").scrollIntoViewIfNeeded();
			const [horizontal, vertical] = await Promise.all([
				page.evaluate(scanGutter, { scope: "#splitter-horizontal-demo", axis: "x" } as const),
				page.evaluate(scanGutter, { scope: "#splitter-vertical-demo", axis: "y" } as const),
			]);
			return {
				"h.centre": horizontal?.centre ?? null,
				"h.before": horizontal?.before ?? null,
				"h.after": horizontal?.after ?? null,
				"h.rect": horizontal?.rect ?? null,
				"v.centre": vertical?.centre ?? null,
				"v.before": vertical?.before ?? null,
				"v.after": vertical?.after ?? null,
				"v.rect": vertical?.rect ?? null,
			};
		},
		failures: (touch, fine) => [
			...expectEqual("the horizontal gutter renders", touch["h.rect"] !== null, true),
			...expectEqual("18px into the start pane hits the gutter", touch["h.before"], true),
			...expectEqual("18px into the end pane hits the gutter", touch["h.after"], true),
			...expectEqual("18px above the vertical gutter hits it", touch["v.before"], true),
			...expectEqual("18px below the vertical gutter hits it", touch["v.after"], true),
			...expectEqual("on fine pointers 18px sideways resolves to the pane", fine["h.before"], false),
			...expectEqual("on fine pointers 18px up resolves to the pane", fine["v.before"], false),
			...expectEqual("the horizontal gutter rect matches the fine run", touch["h.rect"], fine["h.rect"]),
			...expectEqual("the vertical gutter rect matches the fine run", touch["v.rect"], fine["v.rect"]),
		],
	},
	{
		// Sibling rows share the content column's left edge (±1px) whether a row is a leaf (spacer)
		// or a branch (toggle button); .tree-content is the content column element in tree.tsx.
		name: "tree-sibling-align",
		route: `${BASE}/components/tree/`,
		viewport: DESKTOP,
		measure: (page) => page.evaluate(treeSiblingScan),
		failures: (seen) => {
			const groups = (Array.isArray(seen.groups) ? seen.groups : []) as Array<{
				rows: number;
				spread: number | null;
				mixed: boolean;
			}>;
			return [
				...(groups.length > 0 ? [] : ["no sibling groups found on the tree page"]),
				...expectEqual(
					"at least one sibling group mixes leaves and branches",
					groups.some((group) => group.mixed),
					true,
				),
				...groups.flatMap((group, index) =>
					group.spread !== null && group.spread <= 1
						? []
						: [
								`group ${String(index)} (${String(group.rows)} rows): content-column left edges spread ${JSON.stringify(group.spread)}px, expected ≤1`,
							],
				),
			];
		},
	},
	{
		// The calendar trigger sits inside the date field's border box, not beside it.
		name: "field-trailing-inside-date-picker",
		route: `${BASE}/components/date-picker/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const field = document.querySelector<HTMLElement>("#date-picker-demo .date-picker-field");
				const trigger = document.querySelector<HTMLElement>("#date-picker-demo .date-picker-trigger");
				if (!field || !trigger) return { found: false, inside: false, fills: false };
				const f = field.getBoundingClientRect();
				const t = trigger.getBoundingClientRect();
				return {
					found: true,
					inside: t.left >= f.left - 1 && t.right <= f.right + 1 && t.top >= f.top - 1 && t.bottom <= f.bottom + 1,
					fills: t.height >= f.height - 3,
				};
			}),
		failures: (seen) => [
			...expectEqual("the date field renders", seen.found, true),
			...expectEqual("the calendar trigger stays inside the field's border box (±1px)", seen.inside, true),
			...expectEqual("the calendar trigger spans the field's full inner height", seen.fills, true),
		],
	},
	{
		// The clear button sits inside the combobox field, and the field keeps its width without a
		// value: measure, clear, re-measure.
		name: "field-trailing-inside-combobox",
		route: `${BASE}/components/combobox/`,
		viewport: DESKTOP,
		measure: async (page) => {
			const read = () =>
				page.evaluate(() => {
					const field = document.querySelector<HTMLElement>("#combobox-select-demo .combobox-field");
					const clear = document.querySelector<HTMLElement>('#combobox-select-demo button[aria-label="Clear repo"]');
					if (!field) return null;
					const f = field.getBoundingClientRect();
					const c = clear?.getBoundingClientRect() ?? null;
					return {
						width: f.width,
						hasClear: clear !== null,
						fills: c !== null && c.height >= f.height - 3,
						inside:
							c !== null &&
							c.left >= f.left - 1 &&
							c.right <= f.right + 1 &&
							c.top >= f.top - 1 &&
							c.bottom <= f.bottom + 1,
					};
				});
			await page.locator("#combobox-select-demo").scrollIntoViewIfNeeded();
			const withValue = await read();
			await page.locator('#combobox-select-demo button[aria-label="Clear repo"]').click();
			await settle(page);
			const cleared = await read();
			return {
				"value.width": withValue?.width ?? null,
				"value.hasClear": withValue?.hasClear ?? null,
				"value.inside": withValue?.inside ?? null,
				"value.fills": withValue?.fills ?? null,
				"cleared.width": cleared?.width ?? null,
				"cleared.hasClear": cleared?.hasClear ?? null,
			};
		},
		failures: (seen) => [
			...expectEqual(
				"the field renders with a value and a full-height inside clear button",
				[seen["value.hasClear"], seen["value.inside"], seen["value.fills"]],
				[true, true, true],
			),
			...expectEqual("clearing removes the button", seen["cleared.hasClear"], false),
			...(Math.abs(Number(seen["value.width"]) - Number(seen["cleared.width"])) <= 1
				? []
				: [
						`the field is ${String(seen["value.width"])}px wide with a value but ${String(seen["cleared.width"])}px cleared`,
					]),
		],
	},
	{
		// The −/+ steppers sit inside the field's border box, not outside it. Since 3.1 the chrome
		// (border + radius) and the error marker live on .number-input-box, and the .number-input
		// wrapper gained the caption row — measure the box, like .combobox-field/.date-picker-field.
		name: "field-trailing-inside-number-input",
		route: `${BASE}/components/number-input/`,
		viewport: DESKTOP,
		measure: (page) =>
			page.evaluate(() => {
				const root = document.querySelector<HTMLElement>(
					'.demo-section[data-demo="steppers"] .number-input:has(.number-input-box:not(.number-input-error)):not(:has(.number-input-field:disabled))',
				);
				const field = root?.querySelector<HTMLElement>(".number-input-box") ?? null;
				const steppers = root?.querySelector<HTMLElement>(".number-input-steppers") ?? null;
				if (!root || !field || !steppers) return { found: false, inside: false, fills: false };
				const f = field.getBoundingClientRect();
				const s = steppers.getBoundingClientRect();
				return {
					found: true,
					inside: s.left >= f.left - 1 && s.right <= f.right + 1 && s.top >= f.top - 1 && s.bottom <= f.bottom + 1,
					fills: s.height >= f.height - 3,
				};
			}),
		failures: (seen) => [
			...expectEqual("the stepper field renders", seen.found, true),
			...expectEqual("the steppers stay inside the field's border box (±1px)", seen.inside, true),
			...expectEqual("the steppers span the field's full inner height", seen.fills, true),
		],
	},
	// --- phase 3 registrations (3.2d async demos + Astro 7 fixes) -----------------

	{
		// 3.2d: reopening with the slow loader catches the refetch's pending state — the
		// "Searching…" row over the previous results with aria-busy on the listbox — which then
		// settles back to the plain rows.
		name: "combobox-async-pending",
		route: `${BASE}/components/combobox/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const section = page.locator("#combobox-async-demo");
			await section.scrollIntoViewIfNeeded();
			const input = section.locator('[role="combobox"]');
			// First open: the fast (200ms) load lands, so the refetch later is unambiguously pending.
			await input.click();
			await page.keyboard.press("ArrowDown");
			await section.locator(".combobox-option").first().waitFor({ state: "visible" });
			await settle(page);
			// Clicking the "slow search" toggle blurs the panel closed (Combobox closes on any
			// outside blur); reopening starts the 1200ms refetch with the old rows on screen.
			await section.locator("label.toggle").filter({ hasText: "slow search" }).click();
			await section.locator(".combobox-menu").waitFor({ state: "hidden" });
			await input.click();
			await page.keyboard.press("ArrowDown");
			await section.locator(".combobox-status").waitFor({ state: "visible" });
			const pending = await page.evaluate(() => ({
				busy: document.querySelector("#combobox-async-demo .combobox-menu")?.getAttribute("aria-busy") ?? null,
				rows: document.querySelectorAll("#combobox-async-demo .combobox-option").length,
				status: document.querySelector<HTMLElement>("#combobox-async-demo .combobox-status")?.textContent ?? null,
			}));
			await capture("pending", "#combobox-async-demo .combobox-menu");
			// Settle: wait on the state (status row gone, aria-busy cleared), never a fixed sleep.
			await section.locator(".combobox-status").waitFor({ state: "hidden", timeout: 5000 });
			await page.waitForFunction(
				() => document.querySelector("#combobox-async-demo .combobox-menu")?.getAttribute("aria-busy") !== "true",
				undefined,
				{ timeout: 5000 },
			);
			const landed = await page.evaluate(() => ({
				busy: document.querySelector("#combobox-async-demo .combobox-menu")?.getAttribute("aria-busy") ?? null,
				rows: document.querySelectorAll("#combobox-async-demo .combobox-option").length,
			}));
			return {
				"pending.busy": pending.busy,
				"pending.rows": pending.rows,
				"pending.status": pending.status,
				"landed.busy": landed.busy,
				"landed.rows": landed.rows,
			};
		},
		failures: (seen) => [
			...expectEqual("the refetch marks the listbox aria-busy", seen["pending.busy"], "true"),
			...expectEqual("the previous rows stay on screen while pending", seen["pending.rows"], 5),
			...expectEqual("the status row reads Searching…", seen["pending.status"], "Searching…"),
			...expectEqual("aria-busy clears once the refetch lands", seen["landed.busy"], null),
			...expectEqual("the landed rows are the refetched results", seen["landed.rows"], 5),
		],
	},
	{
		// 3.2d: the first load rejects; the demo's custom error row (which keeps the input focused
		// on mousedown) shows "Couldn't load results" with a Retry button, and Retry lands the rows.
		name: "combobox-async-error",
		route: `${BASE}/components/combobox/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const section = page.locator("#combobox-async-error-demo");
			await section.scrollIntoViewIfNeeded();
			await section.locator('[role="combobox"]').click();
			await page.keyboard.press("ArrowDown");
			await section.locator(".combobox-failed").waitFor({ state: "visible" });
			const retry = section.locator(".combobox-failed").getByRole("button", { name: "Retry" });
			const errorRowSeen = await page.evaluate(() => ({
				text: document.querySelector<HTMLElement>("#combobox-async-error-demo .combobox-failed")?.textContent ?? null,
			}));
			await capture("error", "#combobox-async-error-demo .combobox-failed");
			const retrySeen = (await retry.count()) > 0;
			await retry.click();
			await section.locator(".combobox-option").first().waitFor({ state: "visible" });
			await settle(page);
			const recovered = await page.evaluate(() => ({
				failed: document.querySelector("#combobox-async-error-demo .combobox-failed") !== null,
				rows: document.querySelectorAll("#combobox-async-error-demo .combobox-option").length,
			}));
			return {
				"error.text": errorRowSeen.text,
				"error.retry": retrySeen,
				"recovered.failed": recovered.failed,
				"recovered.rows": recovered.rows,
			};
		},
		failures: (seen) => [
			...(typeof seen["error.text"] === "string" && seen["error.text"].startsWith("Couldn't load results")
				? []
				: [`the error row reads ${JSON.stringify(seen["error.text"])}, expected "Couldn't load results (…)"`]),
			...(seen["error.retry"] === true ? [] : ["the error row has no Retry button"]),
			...expectEqual("retrying removes the error row", seen["recovered.failed"], false),
			...expectEqual("the retried load lands the rows", seen["recovered.rows"], 5),
		],
	},
	{
		// 3.2d: a rejected onConfirm renders the inline alert, keeps the dialog open with focus
		// inside it, and a retried confirm closes after the 250ms success delay.
		name: "alert-dialog-confirm-error",
		route: `${BASE}/components/alert-dialog/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const section = page.locator("#alert-dialog-error-demo");
			await section.scrollIntoViewIfNeeded();
			await section.getByRole("button", { name: "retire worker" }).click();
			const dialog = page.locator("dialog[open][role='alertdialog']");
			await dialog.waitFor({ state: "visible" });
			await dialog.getByRole("button", { name: "Retire" }).click();
			await dialog.locator(".alert-dialog-error").waitFor({ state: "visible" });
			const afterError = await page.evaluate(() => {
				const dialogEl = document.querySelector<HTMLElement>("dialog[open][role='alertdialog']");
				const active = document.activeElement;
				return {
					open: dialogEl !== null,
					role: dialogEl?.querySelector(".alert-dialog-error")?.getAttribute("role") ?? null,
					text: dialogEl?.querySelector(".alert-dialog-error")?.textContent ?? null,
					focusInside: dialogEl !== null && active !== null && dialogEl.contains(active),
				};
			});
			await capture("error", "dialog[open][role='alertdialog']");
			await dialog.getByRole("button", { name: "Retire" }).click();
			await dialog.waitFor({ state: "hidden", timeout: 5000 });
			const closed = await page.evaluate(() => document.querySelector("dialog[open][role='alertdialog']") === null);
			return {
				"error.open": afterError.open,
				"error.role": afterError.role,
				"error.text": afterError.text,
				"error.focusInside": afterError.focusInside,
				closed,
			};
		},
		failures: (seen) => [
			...expectEqual("the failed attempt keeps the dialog open", seen["error.open"], true),
			...expectEqual("the inline error is an alert", seen["error.role"], "alert"),
			...expectEqual(
				"the alert renders the demo's errorMessage",
				seen["error.text"],
				"Retire failed: the worker didn't drain in time. Try again.",
			),
			...expectEqual("focus stays inside the dialog", seen["error.focusInside"], true),
			...expectEqual("the retried confirm closes the dialog", seen.closed, true),
		],
	},
	{
		// 3.2d: one toastPromise <li> carries loading → settled in place. The settled state is
		// asserted on the SAME captured element (a replaced node fails or crashes the handle
		// read, never passes vacuously), and the failing promise reuses the toast as an alert.
		name: "toast-promise-settle",
		route: `${BASE}/components/toast/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const section = page.locator("#toast-promise-demo");
			await section.scrollIntoViewIfNeeded();
			await page.getByRole("button", { name: "deploy (settles)" }).click();
			const toast = page.locator(".toaster .toast").first();
			await toast.waitFor({ state: "visible" });
			const handle = await toast.elementHandle();
			const loading = await handle?.evaluate(readToastHandle);
			await capture("loading", ".toaster .toast");
			await page.locator(".toaster .toast-success").first().waitFor({ state: "visible", timeout: 5000 });
			const settled = await handle?.evaluate(readToastHandle);
			await page.getByRole("button", { name: "deploy (fails)" }).click();
			await page.locator(".toaster .toast-error").first().waitFor({ state: "visible", timeout: 5000 });
			const failed = await page.evaluate(() => {
				const el = document.querySelector<HTMLElement>(".toaster .toast-error");
				return {
					role: el?.getAttribute("role") ?? null,
					title: el?.querySelector(".toast-title")?.textContent ?? null,
					icon: el?.querySelector("svg.toast-icon") !== null,
				};
			});
			return {
				"loading.class": loading?.class_attr ?? null,
				"loading.role": loading?.role ?? null,
				"loading.title": loading?.title ?? null,
				"loading.spinner": loading?.spinner ?? null,
				"settled.class": settled?.class_attr ?? null,
				"settled.role": settled?.role ?? null,
				"settled.title": settled?.title ?? null,
				"settled.spinner": settled?.spinner ?? null,
				"settled.icon": settled?.icon ?? null,
				"failed.role": failed.role,
				"failed.title": failed.title,
				"failed.icon": failed.icon,
			};
		},
		failures: (seen) => [
			...expectEqual(
				"the loading toast is a neutral status with a spinner",
				[seen["loading.class"], seen["loading.role"], seen["loading.spinner"]],
				["toast toast-neutral", "status", true],
			),
			...expectEqual("the loading title is 'deploying devpad…'", seen["loading.title"], "deploying devpad…"),
			...expectEqual(
				"the SAME element settles to toast-success with its tone icon",
				[seen["settled.class"], seen["settled.role"], seen["settled.spinner"], seen["settled.icon"]],
				["toast toast-success", "status", false, true],
			),
			...expectEqual("the settled title is 'deployed'", seen["settled.title"], "deployed"),
			...expectEqual(
				"the failed promise reuses the toast as an alert with its tone icon",
				[seen["failed.role"], seen["failed.title"], seen["failed.icon"]],
				["alert", "couldn't deploy", true],
			),
		],
	},
	{
		// Virtual mode: the scroller owns border/radius, so the sticky th sticks to the SCROLLER
		// (not to the table), and the row painted at the scroller's centre at scrollTop 4000 is
		// the row the rendered geometry says is there (windows keep painting through the shift).
		name: "data-table-virtual-sticky",
		route: `${BASE}/components/data-table/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.evaluate(() =>
				document.querySelector("#data-table-virtual-demo .data-table-scroll")?.scrollIntoView({ block: "center" }),
			);
			await page.evaluate(() => {
				const el = document.querySelector<HTMLElement>("#data-table-virtual-demo .data-table-scroll");
				if (el) el.scrollTop = 4000;
			});
			await settle(page);
			const seen = await page.evaluate(readVirtualSticky);
			await capture("scrolled", "#data-table-virtual-demo .data-table-scroll");
			return seen;
		},
		failures: (seen) => {
			const rowHeight = typeof seen.rowHeight === "number" ? seen.rowHeight : 0;
			const border = typeof seen.borderTop === "number" ? seen.borderTop : 0;
			const centreY =
				typeof seen.scrollerTop === "number" && typeof seen.scrollerHeight === "number"
					? seen.scrollerTop + seen.scrollerHeight / 2
					: null;
			const firstRow = typeof seen.firstRowTop === "number" ? seen.firstRowTop : null;
			const startIndex =
				typeof seen.firstRowIndex === "string" && Number.isInteger(Number(seen.firstRowIndex))
					? Number(seen.firstRowIndex)
					: null;
			// What the painted rows say the centre row is: the rows below the first rendered one
			// sit one measured row-height apart.
			const expectedRow =
				rowHeight > 0 && centreY !== null && firstRow !== null && startIndex !== null
					? startIndex + Math.floor((centreY - firstRow) / rowHeight)
					: null;
			const stickyOff =
				typeof seen.thTop === "number" && typeof seen.scrollerTop === "number"
					? Math.abs(seen.thTop - (seen.scrollerTop + border))
					: null;
			return [
				...expectEqual(
					"the scroller's scrollTop after setting 4000 (the check's own premise, ±1)",
					typeof seen.scrollTop === "number" && Math.abs(seen.scrollTop - 4000) <= 1 ? 4000 : seen.scrollTop,
					4000,
				),
				...(typeof seen.rowHeight === "number" && Math.abs(seen.rowHeight - 36) <= 0.5
					? []
					: [`the rendered row height is ${JSON.stringify(seen.rowHeight)}, expected the demo's rowHeight 36 (±0.5)`]),
				// 4000 / 36 = row 111 (0-based) → aria-rowindex 113 under the header; a 1px/row drift
				// would put it ~110 rows off. Expected floor(4000 / 36) + 1, ±1 per the plan.
				...(typeof seen.topRow === "string" && Math.abs(Number(seen.topRow) - (Math.floor(4000 / 36) + 1)) <= 1
					? []
					: [
							`the row under the header is aria-rowindex ${JSON.stringify(seen.topRow)}, expected ~${String(Math.floor(4000 / 36) + 1)}`,
						]),
				...(stickyOff !== null && stickyOff <= 1
					? []
					: [`the sticky th does not sit at the scroller's top (off by ${JSON.stringify(stickyOff)})`]),
				...expectEqual(
					"the row at the scroller's centre",
					seen.centreRow,
					expectedRow === null ? null : String(expectedRow),
				),
			];
		},
	},
	{
		// 1:B: the always-visible faint ↑↓ pair, the sorted arrow at full strength, the hover and
		// focus states, and the full-cell hit area. The ~1.6:1 inactive arrows are decorative by
		// owner decision Q8 (2026-12-18): their COLOUR is asserted, never a contrast ratio.
		name: "data-table-sort-header",
		route: `${BASE}/components/data-table/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const table = "#data-table-sort-demo .data-table-table";
			const duration = "#data-table-sort-demo thead th:nth-child(4)";
			await page.locator("#data-table-sort-demo").scrollIntoViewIfNeeded();
			const [faint, subtle, fg, inactive, focusColour] = await Promise.all([
				probeColor(page, "var(--fg-faint)"),
				probeColor(page, "var(--fg-subtle)"),
				probeColor(page, "var(--fg)"),
				probeColor(page, "color-mix(in oklab, var(--fg-faint) 35%, transparent)"),
				probeColor(page, "var(--focus)"),
			]);
			const unsorted = await page.evaluate(readSortTable);
			await capture("unsorted", table);
			await page.locator(`${duration} .data-table-sort`).click();
			await settle(page);
			const ascending = await page.evaluate(readSortTable);
			await capture("ascending", table);
			await page.locator(`${duration} .data-table-sort`).click();
			await settle(page);
			const descending = await page.evaluate(readSortTable);
			await capture("descending", table);
			await page.locator("#data-table-sort-demo thead th:nth-child(1)").hover();
			await settle(page);
			const hovered = await page.evaluate(readSortTable);
			await capture("hover", table);
			// Focus sits on the clicked duration button; Shift+Tab reaches the neighbouring
			// sortable header, and the keyboard press is what turns :focus-visible on.
			await page.keyboard.press("Shift+Tab");
			await settle(page);
			const focused = await page.evaluate(readSortFocus);
			await capture("focused", table);
			const [runHits, durationHits, pair] = await Promise.all([
				page.evaluate(readSortHits, { th: "#data-table-sort-demo thead th:nth-child(1)" }),
				page.evaluate(readSortHits, { th: duration }),
				page.evaluate(readSortPair, { th: duration }),
			]);
			return {
				faint,
				subtle,
				fg,
				inactive,
				focusColour,
				unsorted,
				ascending,
				descending,
				hovered,
				focused,
				runHits,
				durationHits,
				pair,
			};
		},
		failures: (seen) => {
			const unsorted = headerList(seen.unsorted);
			const ascending = headerList(seen.ascending);
			const descending = headerList(seen.descending);
			const hovered = headerList(seen.hovered);
			const focused = asRecord(seen.focused);
			const unsortedLike = (header: Record<string, unknown>, label: string): string[] => [
				...expectEqual(`${label}: two arrows`, header.icons, 2),
				...expectEqual(
					`${label}: both arrows use the inactive colour`,
					[header.upColour, header.downColour],
					[seen.inactive, seen.inactive],
				),
				...expectEqual(`${label}: the label stays --fg-faint`, header.labelColour, seen.faint),
				...expectEqual(`${label}: no aria-sort`, header.sort, null),
			];
			return [
				...unsorted.flatMap((header, index) => unsortedLike(header, `unsorted header ${String(index)}`)),
				...expectEqual("ascending: aria-sort on the sorted th", ascending.at(2)?.sort, "ascending"),
				...expectEqual(
					"ascending: the up arrow is active at --fg",
					[ascending.at(2)?.upActive, ascending.at(2)?.upColour],
					[true, seen.fg],
				),
				...expectEqual(
					"ascending: the down arrow stays inactive",
					[ascending.at(2)?.downActive, ascending.at(2)?.downColour],
					[false, seen.inactive],
				),
				...expectEqual("ascending: the sorted label is --fg", ascending.at(2)?.labelColour, seen.fg),
				...ascending
					.slice(0, 2)
					.flatMap((header, index) => unsortedLike(header, `ascending: other header ${String(index)}`)),
				...expectEqual("descending: aria-sort on the sorted th", descending.at(2)?.sort, "descending"),
				...expectEqual(
					"descending: the down arrow is active at --fg",
					[descending.at(2)?.downActive, descending.at(2)?.downColour],
					[true, seen.fg],
				),
				...expectEqual(
					"descending: the up arrow stays inactive",
					[descending.at(2)?.upActive, descending.at(2)?.upColour],
					[false, seen.inactive],
				),
				...expectEqual("descending: the sorted label is --fg", descending.at(2)?.labelColour, seen.fg),
				...expectEqual("hover: the unsorted label is --fg-subtle", hovered.at(0)?.labelColour, seen.subtle),
				...expectEqual(
					"hover: the arrows are unchanged",
					[hovered.at(0)?.upColour, hovered.at(0)?.downColour],
					[seen.inactive, seen.inactive],
				),
				...expectEqual("hover: a sorted label stays --fg", hovered.at(2)?.labelColour, seen.fg),
				...expectEqual("focus: the ring is an inset outline", [focused.outline, focused.offset], ["solid", "-2px"]),
				...expectEqual("focus: the ring colour is --focus", focused.colour, seen.focusColour),
				...expectEqual("hit area: the run header's corners land in its button", Object.values(asRecord(seen.runHits)), [
					true,
					true,
					true,
					true,
				]),
				...expectEqual(
					"hit area: the duration header's corners land in its button",
					Object.values(asRecord(seen.durationHits)),
					[true, true, true, true],
				),
				...offByOne("the right-aligned pair hugs the right padding edge", seen.pair, 12),
			];
		},
	},
	{
		// 2:B (fine pointer): boxes fade at rest, reveal on row hover / focus / selection, and the
		// select column never changes width.
		name: "data-table-select-reveal",
		route: `${BASE}/components/data-table/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const table = "#data-table-select-demo .data-table-table";
			await page.locator("#data-table-select-demo").scrollIntoViewIfNeeded();
			const rest = await page.evaluate(readSelectTable);
			await capture("rest", table);
			await page.locator("#data-table-select-demo tbody tr").nth(1).hover();
			await settle(page);
			const hovered = await page.evaluate(readSelectTable);
			await capture("hover", table);
			await page.locator("#data-table-select-demo tbody tr").nth(0).locator(".data-table-select").click();
			await settle(page);
			const selecting = await page.evaluate(readSelectTable);
			await capture("selecting", table);
			await page.reload({ waitUntil: "networkidle" });
			// The click left the mouse over row 1's cell; park it so the reveal below can only be
			// the keyboard's :focus-within, not a surviving :hover.
			await page.mouse.move(0, 0);
			await page.locator("#data-table-select-demo").scrollIntoViewIfNeeded();
			await page.evaluate(() => {
				// The last header control (the demo's headers are sortable buttons after the select-all
				// box), so one Tab lands on row 1's checkbox.
				const controls = document.querySelectorAll<HTMLElement>(
					"#data-table-select-demo .data-table-table thead .checkbox-input, #data-table-select-demo .data-table-table thead .data-table-sort",
				);
				controls.item(controls.length - 1).focus();
			});
			await page.keyboard.press("Tab");
			await settle(page);
			const keyboard = await page.evaluate(readSelectTable);
			await capture("keyboard", table);
			return { rest, hovered, selecting, keyboard };
		},
		failures: (seen) => {
			const rest = asRecord(seen.rest);
			const hovered = asRecord(seen.hovered);
			const selecting = asRecord(seen.selecting);
			const keyboard = asRecord(seen.keyboard);
			const widths = [rest, hovered, selecting, keyboard].map((read) => read.width);
			return [
				...expectEqual("at rest every tbody box is faded", stringList(rest.opacities), ["0", "0", "0", "0", "0", "0"]),
				...expectEqual("at rest the header box is faded too (fine pointer)", rest.headOpacity, "0"),
				...offByOne("the select column is 2.5rem", rest.width, 40),
				...expectEqual("hovering row 2 reveals only its box", stringList(hovered.opacities), [
					"0",
					"1",
					"0",
					"0",
					"0",
					"0",
				]),
				...expectEqual("hovering the table reveals the header box", hovered.headOpacity, "1"),
				...expectEqual("selecting row 1 reveals every box", stringList(selecting.opacities), [
					"1",
					"1",
					"1",
					"1",
					"1",
					"1",
				]),
				...expectEqual("selecting reveals the header box", selecting.headOpacity, "1"),
				...expectEqual("the root carries data-selecting", selecting.selecting, true),
				...expectEqual("the selected row's native checkbox is checked", selecting.checkedMatches, true),
				...expectEqual(
					"the count line announces the selection",
					hasText(selecting.status, "1 of 6 runs selected"),
					true,
				),
				...expectEqual("Tab lands on row 1's checkbox", keyboard.activeRowInput, true),
				...expectEqual("focus reveals row 1's box", stringList(keyboard.opacities).at(0), "1"),
				...expectEqual("the keyboard focus ring paints on the box", keyboard.focusOutline, "solid"),
				...expectEqual("the select column keeps its width in every state", new Set(widths).size, 1),
			];
		},
	},
	{
		// 2:B on touch (Q9: same rules as desktop, plus the always-visible header box). All three
		// ways in work; visuals are identical to the fine-pointer run at the same viewport.
		name: "data-table-select-touch",
		route: `${BASE}/components/data-table/`,
		viewport: DESKTOP,
		touch: true,
		compareFine: true,
		measure: async (page, capture) => {
			await page.locator("#data-table-select-demo").scrollIntoViewIfNeeded();
			const [hoverNone, coarse, rest, cellHits] = await Promise.all([
				page.evaluate(() => matchMedia("(hover: none)").matches),
				isCoarse(page),
				page.evaluate(readSelectTable),
				page.evaluate(readSelectCellHits),
			]);
			// The compareFine run has no touch capability, so a tap degrades to a click there.
			const press = async (locator: Locator) => (hoverNone ? locator.tap() : locator.click());
			await capture("touch-rest", "#data-table-select-demo .data-table-table");
			// Way in (3): keyboard focus reveals a row's box while nothing is selected.
			await page.evaluate(() => {
				document
					.querySelector<HTMLInputElement>("#data-table-select-demo .data-table-table tbody .checkbox-input")
					?.focus();
			});
			await settle(page);
			const focused = await page.evaluate(readSelectTable);
			await page.evaluate(() => {
				if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
			});
			await settle(page);
			// Way in (2): tapping an invisible select cell still toggles that row.
			await press(page.locator("#data-table-select-demo tbody tr").nth(1).locator(".data-table-select"));
			await settle(page);
			const tapped = await page.evaluate(readSelectTable);
			await capture("touch-selecting", "#data-table-select-demo .data-table-table");
			// Way in (1): the always-visible header select-all box selects every row.
			await page.reload({ waitUntil: "networkidle" });
			await page.waitForFunction(
				() => document.querySelectorAll('astro-island[ssr][client="load"]').length === 0,
				undefined,
				{ timeout: 10_000 },
			);
			await page.mouse.move(0, 0);
			await page.locator("#data-table-select-demo").scrollIntoViewIfNeeded();
			await press(page.locator("#data-table-select-demo .data-table-table thead .data-table-select"));
			await settle(page);
			const [allSelected, clearBand, rects] = await Promise.all([
				page.evaluate(readSelectTable),
				page.evaluate(readClearBandProbe),
				page.evaluate(readSelectRects),
			]);
			return { hoverNone, coarse, rest, cellHits, focused, tapped, allSelected, clearBand, rects };
		},
		failures: (touch, fine) => {
			const rest = asRecord(touch.rest);
			const focused = asRecord(touch.focused);
			const tapped = asRecord(touch.tapped);
			const allSelected = asRecord(touch.allSelected);
			return [
				...expectEqual("hover: none is emulated", touch.hoverNone, true),
				...expectEqual("pointer: coarse is emulated", touch.coarse, true),
				...expectEqual("at rest the tbody boxes stay hidden on touch", stringList(rest.opacities), [
					"0",
					"0",
					"0",
					"0",
					"0",
					"0",
				]),
				...expectEqual("at rest the header select-all box is visible (Q9)", rest.headOpacity, "1"),
				...expectEqual("keyboard focus reveals only the focused row's box", stringList(focused.opacities), [
					"1",
					"0",
					"0",
					"0",
					"0",
					"0",
				]),
				...expectEqual("keyboard focus reveals the header box too", focused.headOpacity, "1"),
				...expectEqual("keyboard focus selects nothing", focused.selecting, false),
				...expectEqual("tapping row 2's cell selects it", hasText(tapped.status, "1 of 6 runs selected"), true),
				...expectEqual("tapping a cell sets data-selecting", tapped.selecting, true),
				...expectEqual("a tapped row's native checkbox state follows the selection", tapped.checkedMatches, true),
				...expectEqual(
					"every row's native checkbox state follows the header select-all",
					allSelected.checkedMatches,
					true,
				),
				...expectEqual("tapping a cell reveals every box", stringList(tapped.opacities), [
					"1",
					"1",
					"1",
					"1",
					"1",
					"1",
				]),
				...expectEqual(
					"tapping the header box selects every row",
					hasText(allSelected.status, "6 of 6 runs selected"),
					true,
				),
				...expectEqual("the Clear button's band does not cover the thead", touch.clearBand, false),
				...cellHitProblems(touch.cellHits),
				...expectEqual("cell and box rects match the fine-pointer run", touch.rects, fine.rects),
			];
		},
	},
	{
		// reset.css declares color-scheme under the same selectors as the dark tokens, so a forced
		// data-theme flips UA chrome (scrollbars, form controls), not just the token values.
		name: "color-scheme-forced-dark",
		route: `${BASE}/components/data-table/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const before = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
			await page.evaluate(() => {
				document.documentElement.dataset.theme = "dark";
			});
			await settle(page);
			const after = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
			await capture("forced-dark", "#data-table-select-demo");
			return { before, after };
		},
		failures: (seen) => [
			...expectEqual("a forced-dark page reports colorScheme: dark", seen.after, "dark"),
			...expectEqual(
				"forcing dark flips a light page's color-scheme",
				seen.before !== seen.after || seen.before === "dark",
				true,
			),
		],
	},
	{
		// Card mode below 640px (touch + coarse): the thead becomes a visible toolbar — select-all
		// first, then compact sort chips — and no focusable control is left invisible anywhere.
		name: "data-table-card-toolbar",
		route: `${BASE}/components/data-table/`,
		viewport: MOBILE,
		touch: true,
		measure: async (page, capture) => {
			await page.locator("#data-table-select-demo").scrollIntoViewIfNeeded();
			const [bgAlt, tint, coarse] = await Promise.all([
				probeColor(page, "var(--bg-alt)"),
				probeColor(page, "var(--primary-tint-active)"),
				isCoarse(page),
			]);
			const toolbar = await page.evaluate(readCardToolbar);
			const invisible = await page.evaluate(readInvisibleTheadControls);
			await capture("toolbar", "#data-table-select-demo");
			// A tap on the "seconds" chip sorts by it: the th's aria-sort appears.
			const secondsChip = page
				.locator("#data-table-select-demo thead th", { hasText: "seconds" })
				.locator(".data-table-sort");
			await secondsChip.tap();
			await settle(page);
			const sorted = await page.evaluate(readCardToolbar);
			// Tapping the first card's select cell selects it; the tint paints the whole card.
			await page.locator("#data-table-select-demo tbody tr").nth(0).locator(".data-table-select").tap();
			await settle(page);
			const selection = await page.evaluate(readCardSelection);
			await capture("selected", "#data-table-select-demo");
			return { bgAlt, tint, coarse, toolbar, invisible, sorted, selection };
		},
		failures: (seen) => {
			const toolbar = asRecord(seen.toolbar);
			const sorted = asRecord(seen.sorted);
			const selection = asRecord(seen.selection);
			const chips = recordList(toolbar.chips);
			const sortedChips = recordList(sorted.chips);
			const seconds = sortedChips.find((chip) => asRecord(chip).text === "seconds");
			const others = sortedChips.filter((chip) => asRecord(chip).text !== "seconds");
			return [
				...expectEqual("pointer: coarse is emulated", seen.coarse, true),
				...expectEqual("the table opts into the card toolbar", toolbar.hasToolbarAttr, true),
				...(Number(toolbar.toolbarWidth) > 0 && Number(toolbar.toolbarHeight) > 0
					? []
					: [
							`the toolbar is not visible (${JSON.stringify(toolbar.toolbarWidth)}x${JSON.stringify(toolbar.toolbarHeight)})`,
						]),
				...expectEqual("the select-all box is visible in the toolbar", toolbar.selectAllOpacity, "1"),
				...(Number(toolbar.selectAllWidth) > 0 && Number(toolbar.selectAllHeight) > 0
					? []
					: ["the select-all box has no size in the toolbar"]),
				...expectEqual("one compact chip per sortable column", chips.length, 3),
				...chips.flatMap((chip, index) =>
					Number(asRecord(chip).width) > 0 && Number(asRecord(chip).height) > 0
						? []
						: [`chip ${String(index)} (${String(asRecord(chip).text)}) has no size`],
				),
				...expectEqual("the chips use the --bg-alt chip surface", asRecord(chips.at(0)).bg, seen.bgAlt),
				...expectEqual(
					"the select-all sits before the first chip",
					Number(toolbar.selectAllX) < Number(asRecord(chips.at(0)).x),
					true,
				),
				...expectEqual("no invisible focusable control in any thead", seen.invisible, []),
				...expectEqual("tapping the seconds chip sorts by it", asRecord(seconds).thSort, "ascending"),
				...expectEqual(
					"the other headers stay unsorted",
					others.map((chip) => asRecord(chip).thSort),
					[null, null],
				),
				...expectEqual("tapping a card's select cell selects it", selection.selectedClass, true),
				...expectEqual("the selected card's native checkbox follows", selection.checked, true),
				...expectEqual("the selected card paints the selection tint", selection.rowBg, seen.tint),
				...expectEqual("the selected card's corners resolve into it (3px inset)", selection.corners, [
					true,
					true,
					true,
					true,
				]),
				...(typeof selection.selectLeft === "number" && typeof selection.valueRight === "number"
					? selection.valueRight <= selection.selectLeft + 1
						? []
						: [
								`the first value runs ${String(Math.round(selection.valueRight - selection.selectLeft))}px into the anchored select cell`,
							]
					: ["the first value's clear-of-select-cell geometry was not read"]),
			];
		},
	},
	{
		// The count line is height-reserved (min-height), so the first selection must not push the
		// table down by growing the line when the Clear button appears.
		name: "data-table-selection-no-shift",
		route: `${BASE}/components/data-table/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator("#data-table-select-demo").scrollIntoViewIfNeeded();
			await settle(page);
			const before = await page.evaluate(readSelectionShift);
			await page.locator("#data-table-select-demo tbody tr").nth(0).locator(".data-table-select").click();
			await settle(page);
			const after = await page.evaluate(readSelectionShift);
			await capture("selected", "#data-table-select-demo");
			return { before, after };
		},
		failures: (seen) => {
			const before = asRecord(seen.before);
			const after = asRecord(seen.after);
			const topDelta =
				typeof before.tableTop === "number" && typeof after.tableTop === "number"
					? Math.abs(after.tableTop - before.tableTop)
					: null;
			const lineDelta =
				typeof before.lineHeight === "number" && typeof after.lineHeight === "number"
					? Math.abs(after.lineHeight - before.lineHeight)
					: null;
			return [
				...(topDelta !== null && topDelta <= 0.5
					? []
					: [`the table's top moved ${JSON.stringify(topDelta)}px on the first selection (expected ±0.5)`]),
				...(lineDelta !== null && lineDelta <= 0.5
					? []
					: [
							`the count line's height changed by ${JSON.stringify(lineDelta)}px on the first selection (expected ±0.5)`,
						]),
				...expectEqual("the count line announces the selection", hasText(after.status, "1 of 6 runs selected"), true),
			];
		},
	},
	{
		// A virtual table without onRowClick has no focusable rows: the scroller itself is the
		// keyboard path (role=region, named, tabindex 0, natively scrollable on PageDown).
		name: "data-table-virtual-region",
		route: `${BASE}/components/data-table/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator("#data-table-virtual-demo").scrollIntoViewIfNeeded();
			const region = await page.evaluate(readVirtualRegion);
			await page.evaluate(() =>
				document.querySelector<HTMLElement>("#data-table-virtual-demo .data-table-scroll")?.focus(),
			);
			await settle(page);
			await page.keyboard.press("PageDown");
			await settle(page);
			const after = await page.evaluate(readVirtualRegion);
			await capture("paged", "#data-table-virtual-demo .data-table-scroll");
			return { region, after };
		},
		failures: (seen) => {
			const region = asRecord(seen.region);
			const after = asRecord(seen.after);
			return [
				...expectEqual("the scroller is a region", region.role, "region"),
				...expectEqual("the region is named by the table's label", region.label, "runs, virtual"),
				...expectEqual("the region is keyboard-reachable", region.tabIndex, 0),
				...(typeof region.scrollTop === "number" &&
				typeof after.scrollTop === "number" &&
				after.scrollTop > region.scrollTop
					? []
					: [
							`PageDown did not scroll the focused region (scrollTop ${JSON.stringify(region.scrollTop)} → ${JSON.stringify(after.scrollTop)})`,
						]),
			];
		},
	},
	// --- JsonTree + LogViewer registrations (tier 3, task 2.4) --------------------

	{
		// Structure of the run demo: Tree semantics, expansion seed, concise a11y labels,
		// previews (4:B) and the per-row copy actions.
		name: "json-tree",
		route: `${BASE}/components/json-tree/`,
		viewport: DESKTOP,
		measure: async (page) => {
			await page.locator(JSON_TREE).scrollIntoViewIfNeeded();
			const rows: Record<string, unknown> = {};
			for (const [key, id] of [
				["root", ""],
				["id", "/id"],
				["stages", "/stages"],
				["attempt", "/attempt"],
				["cached", "/cached"],
				["error", "/error"],
			] as const) {
				rows[key] = await page.evaluate(readTreeRow, { scope: JSON_TREE, id });
			}
			rows.copy = await page.evaluate(readCopyButtons, JSON_TREE);
			return rows;
		},
		failures: (seen) => {
			const root = asRecord(seen.root);
			const id = asRecord(seen.id);
			const stages = asRecord(seen.stages);
			const attempt = asRecord(seen.attempt);
			const cached = asRecord(seen.cached);
			const error = asRecord(seen.error);
			const copy = asRecord(seen.copy);
			return [
				...expectEqual(
					"the root row is expanded by default",
					[root.expanded, root.label],
					["true", "root, object, 7 keys"],
				),
				...expectEqual(
					"the root row previews the payload (4:B)",
					root.preview,
					'{id: "r_9f2c", package: "anthropic-search", stages: […], …}',
				),
				...expectEqual("the id row", [id.label, id.value], ["id: r_9f2c", '"r_9f2c"']),
				...expectEqual("stages starts collapsed", stages.expanded, "false"),
				...expectEqual("the stages preview matches the 4:B reference", stages.preview, STAGES_PREVIEW),
				...expectEqual("the attempt row", [attempt.label, attempt.value], ["attempt: 2", "2"]),
				...expectEqual("the cached row", [cached.label, cached.value], ["cached: false", "false"]),
				...expectEqual("the error row", [error.label, error.value], ["error: null", "null"]),
				...expectEqual("each visible row has copy value + copy path buttons", copy, { value: 8, path: 8 }),
			];
		},
	},
	{
		// 4:B: the preview text and colours at rest, then Right on stages — four child rows,
		// aria-expanded true, and the expanded row KEEPS its preview (Q10).
		name: "json-tree-preview",
		route: `${BASE}/components/json-tree/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const [faint, success, info, warning] = await Promise.all([
				probeColor(page, "var(--fg-faint)"),
				probeColor(page, "var(--success-fg)"),
				probeColor(page, "var(--info-fg)"),
				probeColor(page, "var(--warning-fg)"),
			]);
			await page.locator(JSON_TREE).scrollIntoViewIfNeeded();
			const read = async (id: string) => page.evaluate(readTreeRow, { scope: JSON_TREE, id });
			const stages = await read("/stages");
			const idRow = await read("/id");
			const attempt = await read("/attempt");
			const cached = await read("/cached");
			const error = await read("/error");
			await capture("collapsed", JSON_TREE);
			await page.evaluate(() =>
				document.querySelector<HTMLElement>('#json-tree-demo [data-tree-id="/stages"]')?.focus(),
			);
			await page.keyboard.press("ArrowRight");
			await settle(page);
			const expanded = await read("/stages");
			const children = await Promise.all([0, 1, 2, 3].map((i) => read(`/stages/${String(i)}`)));
			await capture("expanded", JSON_TREE);
			return {
				faint,
				success,
				info,
				warning,
				stages,
				idRow,
				attempt,
				cached,
				error,
				expanded,
				children,
			};
		},
		failures: (seen) => {
			const stages = asRecord(seen.stages);
			const expanded = asRecord(seen.expanded);
			const children = Array.isArray(seen.children) ? seen.children.map(asRecord) : [];
			return [
				...expectEqual(
					"the collapsed stages row is aria-hidden-previewed at --fg-faint",
					[stages.preview, stages.previewColour],
					[STAGES_PREVIEW, seen.faint],
				),
				...expectEqual("the string value is --success-fg", asRecord(seen.idRow).valueColour, seen.success),
				...expectEqual("the number value is --info-fg", asRecord(seen.attempt).valueColour, seen.info),
				...expectEqual("the boolean value is --warning-fg", asRecord(seen.cached).valueColour, seen.warning),
				...expectEqual(
					"null is faint italic",
					[asRecord(seen.error).valueColour, asRecord(seen.error).fontStyle],
					[seen.faint, "italic"],
				),
				...expectEqual("Right expands stages", expanded.expanded, "true"),
				...expectEqual("four child rows exist", children.filter((child) => child.id !== null).length, 4),
				...children.flatMap((child, index) =>
					expectEqual(
						`child ${String(index)} preview + label`,
						[child.preview, child.label],
						[STAGE_PREVIEWS.at(index) ?? null, `${String(index)}, object, 3 keys`],
					),
				),
				...expectEqual("the expanded stages row keeps its preview (Q10)", expanded.preview, STAGES_PREVIEW),
				...expectEqual("treeitems name themselves concisely", expanded.label, "stages, array, 4 items"),
			];
		},
	},
	{
		// At 390px the previews ellipsize inside their rows; nothing widens the page.
		name: "json-tree-long-keys-390",
		route: `${BASE}/components/json-tree/`,
		viewport: MOBILE,
		measure: async (page, capture) => {
			const seen = await page.evaluate(readNarrowPreviews, "#json-tree-narrow-demo");
			await capture("narrow", "#json-tree-narrow-demo");
			return seen;
		},
		failures: (seen) => {
			const previews = Array.isArray(seen.previews) ? seen.previews : [];
			return [
				...(previews.length >= 3 ? [] : [`expected the deploy demo's previews, saw ${String(previews.length)}`]),
				...(previews.every((preview) => {
					const record = asRecord(preview);
					return Number(record.scrollWidth) > Number(record.clientWidth);
				})
					? []
					: ["a preview span does not truncate with an ellipsis (scrollWidth <= clientWidth)"]),
				...expectEqual("rows wider than the viewport", seen.overflows, 0),
				...(Number(seen.pageScrollWidth) <= 390
					? []
					: [`page is ${String(seen.pageScrollWidth)}px wide at a 390px viewport`]),
			];
		},
	},
	{
		// Keyboard: Right expands and Left collapses, focus never leaves the row, and the
		// focused row paints --bg-alt with the inset ring.
		name: "json-tree-keyboard",
		route: `${BASE}/components/json-tree/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const [bgAlt, focus] = await Promise.all([probeColor(page, "var(--bg-alt)"), probeColor(page, "var(--focus)")]);
			await page.locator(JSON_TREE).scrollIntoViewIfNeeded();
			await page.evaluate(() => document.querySelector<HTMLElement>('#json-tree-demo [data-tree-id=""]')?.focus());
			// Rows in order: root, id, package, stages — three ArrowDowns from the root.
			for (let step = 0; step < 3; step += 1) await page.keyboard.press("ArrowDown");
			await settle(page);
			const read = async (id: string) => page.evaluate(readTreeRow, { scope: JSON_TREE, id });
			const before = await read("/stages");
			await page.keyboard.press("ArrowRight");
			await settle(page);
			const afterRight = await read("/stages");
			await capture("focused", JSON_TREE);
			await page.keyboard.press("ArrowLeft");
			await settle(page);
			const afterLeft = await read("/stages");
			return { bgAlt, focus, before, afterRight, afterLeft };
		},
		failures: (seen) => {
			const before = asRecord(seen.before);
			const afterRight = asRecord(seen.afterRight);
			const afterLeft = asRecord(seen.afterLeft);
			return [
				...expectEqual("ArrowDown lands on the stages row", [before.active, before.id], [true, "/stages"]),
				...expectEqual("Right expands the focused row", afterRight.expanded, "true"),
				...expectEqual("focus stays on the row with the tab stop", [afterRight.active, afterRight.tabIndex], [true, 0]),
				...expectEqual("the focused row paints --bg-alt", afterRight.mainBg, seen.bgAlt),
				...expectEqual(
					"the focused row shows the inset --focus ring",
					[afterRight.mainOutline, afterRight.mainOutlineOffset, afterRight.mainOutlineColour],
					["solid", "-2px", seen.focus],
				),
				...expectEqual(
					"Left collapses the row again",
					[afterLeft.expanded, afterLeft.active, afterLeft.tabIndex],
					["false", true, 0],
				),
			];
		},
	},
	{
		// Hover keys on the row (.tree-main:hover), not on descendants: hovering a child row
		// reveals only that row's actions and tints only that row — never its ancestors.
		name: "json-tree-hover-single",
		route: `${BASE}/components/json-tree/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const bgAlt = await probeColor(page, "var(--bg-alt)");
			await page.locator(JSON_TREE).scrollIntoViewIfNeeded();
			await page.evaluate(() =>
				document.querySelector<HTMLElement>('#json-tree-demo [data-tree-id="/stages"]')?.focus(),
			);
			await page.keyboard.press("ArrowRight");
			await settle(page);
			// Blur so the keyboard focus tint can't double as a hover tint on the ancestor.
			await page.evaluate(() => {
				if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
			});
			await settle(page);
			await page.locator('#json-tree-demo [data-tree-id="/stages/0"] > .tree-main').hover();
			await settle(page);
			const child = await page.evaluate(readJsonHoverRow, "/stages/0");
			const parent = await page.evaluate(readJsonHoverRow, "/stages");
			const root = await page.evaluate(readJsonHoverRow, "");
			await capture("hovered", JSON_TREE);
			return { bgAlt, child, parent, root };
		},
		failures: (seen) => {
			const child = asRecord(seen.child);
			const parent = asRecord(seen.parent);
			const root = asRecord(seen.root);
			return [
				...expectEqual("the hovered child row tints --bg-alt", child.mainBg, seen.bgAlt),
				...expectEqual("the hovered child row reveals its actions", child.actionOpacity, "1"),
				...expectEqual("the ancestor row's tint stays off", parent.mainBg, "rgba(0, 0, 0, 0)"),
				...expectEqual("the ancestor row's actions stay hidden", parent.actionOpacity, "0"),
				...expectEqual("the root row's tint stays off", root.mainBg, "rgba(0, 0, 0, 0)"),
				...expectEqual("the root row's actions stay hidden", root.actionOpacity, "0"),
			];
		},
	},
	{
		// At 390px the copy actions hang absolute (zero width at rest), so they no longer eat
		// the row's width and the demo's keys fit instead of truncating.
		name: "json-tree-actions-no-width",
		route: `${BASE}/components/json-tree/`,
		viewport: MOBILE,
		measure: async (page, capture) => {
			await page.locator("#json-tree-narrow-demo").scrollIntoViewIfNeeded();
			await settle(page);
			const seen = await page.evaluate(readJsonActionsGeometry);
			await capture("narrow", "#json-tree-narrow-demo");
			return seen;
		},
		failures: (seen) => [
			...expectEqual("the actions hang out of the flow", seen.actionsPosition, "absolute"),
			...expectEqual("the actions are invisible at rest", seen.actionsOpacity, "0"),
			...(typeof seen.contentGap === "number" && seen.contentGap <= 1
				? []
				: [`the actions reserve ${JSON.stringify(seen.contentGap)}px of the row's width at rest`]),
			...(Number(seen.keys) >= 10 ? [] : [`expected the page's json keys, saw ${String(seen.keys)}`]),
			...expectEqual("keys truncate at 390px", seen.truncatedKeys, 0),
		],
	},
	{
		// Keyboard copy: `c` on a focused row copies the value, Shift+C the path; the demo's
		// injectable clipboard records the write on the section's data-clipboard attribute and
		// the row's copy button flashes the check icon.
		name: "json-tree-keyboard-copy",
		route: `${BASE}/components/json-tree/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(JSON_TREE).scrollIntoViewIfNeeded();
			await page.evaluate(() => document.querySelector<HTMLElement>('#json-tree-demo [data-tree-id="/id"]')?.focus());
			await settle(page);
			await page.keyboard.press("c");
			await settle(page);
			const valueFlash = await page.evaluate(readJsonCopyFlash, "/id");
			const copied = await page.evaluate(
				() => document.querySelector("#json-tree-demo")?.getAttribute("data-clipboard") ?? null,
			);
			await capture("copied-value", JSON_TREE);
			await page.keyboard.press("Shift+C");
			await settle(page);
			const pathFlash = await page.evaluate(readJsonCopyFlash, "/id");
			const copiedPath = await page.evaluate(
				() => document.querySelector("#json-tree-demo")?.getAttribute("data-clipboard") ?? null,
			);
			return { valueFlash, copied, pathFlash, copiedPath };
		},
		failures: (seen) => {
			const valueFlash = asRecord(seen.valueFlash);
			const pathFlash = asRecord(seen.pathFlash);
			return [
				...expectEqual("c copies the focused row's value", seen.copied, '"r_9f2c"'),
				...expectEqual(
					"the Copy value button flashes the check",
					[valueFlash.valueFlash, valueFlash.pathFlash],
					[true, false],
				),
				...expectEqual("Shift+C copies the row's path", seen.copiedPath, "/id"),
				...expectEqual(
					"the Copy path button flashes the check",
					[pathFlash.valueFlash, pathFlash.pathFlash],
					[false, true],
				),
			];
		},
	},
	{
		// 5:A + AD2: lines are exactly rowHeight tall and never drift after a deep scroll.
		name: "log-viewer-row-height",
		route: `${BASE}/components/log-viewer/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(LOG_VIEWER).scrollIntoViewIfNeeded();
			const rest = await page.evaluate(readLogState, LOG_VIEWER);
			await page.evaluate(() => {
				const viewport = document.querySelector<HTMLElement>("#log-viewer-demo .log-viewer-viewport");
				if (viewport) viewport.scrollTop = 4000;
			});
			await settle(page);
			const scrolled = await page.evaluate(readLogState, LOG_VIEWER);
			await capture("scrolled", LOG_VIEWER);
			return { rest, scrolled };
		},
		failures: (seen) => {
			const rest = asRecord(seen.rest);
			const scrolled = asRecord(seen.scrolled);
			const heights = Array.isArray(scrolled.heights) ? (scrolled.heights as number[]) : [];
			return [
				...expectEqual("the viewport disables scroll anchoring", rest.anchor, "none"),
				...(heights.every((height) => Math.abs(height - 20) <= 0.5)
					? []
					: [`rendered line heights are ${JSON.stringify(heights)}, expected 20px ±0.5`]),
				...expectEqual("after scrollTop = 4000 the line under the top edge is 201", scrolled.topLinePosinset, 201),
			];
		},
	},
	{
		// 6:A while following: an append lands pinned at the bottom, the last line stays
		// visible and no pill exists.
		name: "log-viewer-follow",
		route: `${BASE}/components/log-viewer/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(LOG_VIEWER).scrollIntoViewIfNeeded();
			await settle(page);
			const before = await page.evaluate(readLogState, LOG_VIEWER);
			await page.getByRole("button", { name: "append 200 lines" }).click();
			await settle(page);
			const after = await page.evaluate(readLogState, LOG_VIEWER);
			await capture("following", LOG_VIEWER);
			return { before, after };
		},
		failures: (seen) => {
			const before = asRecord(seen.before);
			const after = asRecord(seen.after);
			const gap = aboveNativeBottom(after);
			return [
				...expectEqual("the demo starts following with no pill", [before.following, before.pill], [true, null]),
				...expectEqual("the append keeps following", after.following, true),
				...(gap !== null && Math.abs(gap) <= 1
					? []
					: [`after the append scrollTop is ${String(gap)}px above the native bottom (expected ±1)`]),
				...(after.lastTop !== null &&
				after.viewportTop !== null &&
				after.viewportBottom !== null &&
				Number(after.lastTop) >= Number(after.viewportTop) - 1 &&
				Number(after.lastTop) < Number(after.viewportBottom)
					? []
					: ["the last line's rect is not inside the viewport after the append"]),
				...expectEqual("no pill while following", after.pill, null),
			];
		},
	},
	{
		// 6:A unfollowed: scrolling up releases follow, an append leaves scrollTop alone and
		// raises the "200 new lines" pill at the bottom-right; clicking it jumps to the bottom.
		name: "log-viewer-unfollow",
		route: `${BASE}/components/log-viewer/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(LOG_VIEWER).scrollIntoViewIfNeeded();
			await settle(page);
			await page.evaluate(() => {
				const viewport = document.querySelector<HTMLElement>("#log-viewer-demo .log-viewer-viewport");
				if (viewport) viewport.scrollTop -= 300;
			});
			await settle(page);
			const scrolledUp = await page.evaluate(readLogState, LOG_VIEWER);
			await page.getByRole("button", { name: "append 200 lines" }).click();
			await settle(page);
			const appended = await page.evaluate(readLogState, LOG_VIEWER);
			await capture("unfollowed", LOG_VIEWER);
			await page.locator(`${LOG_VIEWER} .log-viewer-pill`).click();
			await settle(page);
			const refollowed = await page.evaluate(readLogState, LOG_VIEWER);
			await capture("refollowed", LOG_VIEWER);
			return { scrolledUp, appended, refollowed };
		},
		failures: (seen) => {
			const scrolledUp = asRecord(seen.scrolledUp);
			const appended = asRecord(seen.appended);
			const refollowed = asRecord(seen.refollowed);
			const gap = aboveNativeBottom(refollowed);
			return [
				...expectEqual("scrolling up releases the follow", scrolledUp.following, false),
				...expectEqual(
					"the append leaves scrollTop unchanged (anchoring is off)",
					appended.scrollTop,
					scrolledUp.scrollTop,
				),
				...expectEqual("the pill counts the unseen lines", appended.pill, "200 new lines"),
				...expectEqual("the pill shows while unfollowed", appended.following, false),
				...pillBottomRightFailures(appended),
				...expectEqual("clicking the pill re-engages the follow", refollowed.following, true),
				...expectEqual("the pill is gone after the jump", refollowed.pill, null),
				...(gap !== null && Math.abs(gap) <= 1
					? []
					: [`after the jump scrollTop is ${String(gap)}px above the native bottom (expected ±1)`]),
			];
		},
	},
	{
		// Anatomy: tone-coloured level words, positions and the window at the tail on mount.
		name: "log-viewer",
		route: `${BASE}/components/log-viewer/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(LOG_VIEWER).scrollIntoViewIfNeeded();
			const seen = await page.evaluate(readLogState, LOG_VIEWER);
			await capture("tail", LOG_VIEWER);
			return seen;
		},
		failures: (seen) => {
			const heights = Array.isArray(seen.heights) ? (seen.heights as number[]) : [];
			const levels = asRecord(seen.levels);
			return [
				...expectEqual("the viewport disables scroll anchoring", seen.anchor, "none"),
				...expectEqual("the demo mounts following", seen.following, true),
				...expectEqual("every line reports the full list size", seen.setsize, 300),
				...expectEqual("the tail window ends at the last line", seen.lastPosinset, 300),
				...(heights.every((height) => Math.abs(height - 20) <= 0.5)
					? []
					: [`line heights are ${JSON.stringify(heights)}, expected 20px ±0.5`]),
				...expectEqual(
					"all four level words render in the tail window",
					[levels.debug, levels.info, levels.warn, levels.error].map(Number).map((n) => n >= 1),
					[true, true, true, true],
				),
				...expectEqual("no pill while following", seen.pill, null),
			];
		},
	},
	{
		// The keyboard-reachable viewport shows the inset --focus ring when focused, matching
		// the DataTable/JsonTree row rings.
		name: "log-viewer-focus",
		route: `${BASE}/components/log-viewer/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const focus = await probeColor(page, "var(--focus)");
			await page.locator(LOG_VIEWER).scrollIntoViewIfNeeded();
			await page.evaluate(() => document.querySelector<HTMLElement>("#log-viewer-demo .log-viewer-viewport")?.focus());
			await settle(page);
			const ring = await page.evaluate(readOutlineRing, "#log-viewer-demo .log-viewer-viewport");
			await capture("focused", LOG_VIEWER);
			return { focus, ring };
		},
		failures: (seen) => {
			const ring = asRecord(seen.ring);
			return [
				...expectEqual(
					"the focused viewport's ring is an inset outline",
					[ring.outline, ring.offset],
					["solid", "-2px"],
				),
				...expectEqual("the ring colour is --focus", ring.colour, seen.focus),
			];
		},
	},
	...waterfallChecks,
	{
		// 8:A anatomy on the patch demo: tone classes on the right rows, the sr-only kind
		// prefixes, the collapsed fold and the header counts.
		name: "diff-view",
		route: `${BASE}/components/diff-view/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(DIFF_VIEW).scrollIntoViewIfNeeded();
			const seen = await page.evaluate(readDiffState, DIFF_VIEW);
			await capture("unified", DIFF_VIEW);
			return seen;
		},
		failures: (seen) => {
			const classes = Array.isArray(seen.classes) ? (seen.classes as string[]) : [];
			const marks = Array.isArray(seen.marks) ? (seen.marks as string[]) : [];
			const prefixes = Array.isArray(seen.srPrefixes) ? (seen.srPrefixes as string[]) : [];
			const removedAt = classes.indexOf("diff-line-removed");
			const addedAt = classes.indexOf("diff-line-added");
			return [
				...expectEqual(
					"the fold row is collapsed",
					[seen.foldExpanded, seen.foldLabel],
					[false, "Show 7 unchanged lines"],
				),
				...expectEqual("8 rows render (fold + 3 kept + 2 changed + 2 tail)", seen.rowCount, 8),
				...(removedAt >= 0 && addedAt === removedAt + 1
					? []
					: [
							`the added row does not follow the removed row (removed at ${String(removedAt)}, added at ${String(addedAt)})`,
						]),
				...expectEqual("the removed row shows − and the added row +", [marks[removedAt], marks[addedAt]], ["−", "+"]),
				...expectEqual(
					"only the two changed rows carry an sr-only kind prefix",
					[prefixes[removedAt], prefixes[addedAt], prefixes[0], prefixes[1]],
					["removed: ", "added: ", "", ""],
				),
				...expectEqual("unchanged rows carry no tone class", classes.filter((name) => name === "").length, 5),
			];
		},
	},
	{
		// Expanding: the button stays mounted and focused, the hidden lines appear after it and
		// the label flips to Hide-N; collapsing returns to the original row count.
		name: "diff-view-expand",
		route: `${BASE}/components/diff-view/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(DIFF_VIEW).scrollIntoViewIfNeeded();
			const collapsed = await page.evaluate(readDiffState, DIFF_VIEW);
			await capture("collapsed", DIFF_VIEW);
			await page.locator(`${DIFF_VIEW} .diff-fold-btn`).click();
			await settle(page);
			const expanded = await page.evaluate(readDiffState, DIFF_VIEW);
			await capture("expanded", DIFF_VIEW);
			await page.locator(`${DIFF_VIEW} .diff-fold-btn`).click();
			await settle(page);
			const recollapsed = await page.evaluate(readDiffState, DIFF_VIEW);
			return { collapsed, expanded, recollapsed };
		},
		failures: (seen) => {
			const collapsed = asRecord(seen.collapsed);
			const expanded = asRecord(seen.expanded);
			const recollapsed = asRecord(seen.recollapsed);
			return [
				...expectEqual(
					"the button flips to Hide-7 and stays expanded=true",
					[expanded.foldExpanded, expanded.foldLabel],
					[true, "Hide 7 unchanged lines"],
				),
				...expectEqual("the 7 hidden lines appear after the button", expanded.rowCount, 15),
				...(String(expanded.focusClass).includes("diff-fold-btn")
					? []
					: [
							`focus left the fold button after expanding (activeElement class ${JSON.stringify(expanded.focusClass)})`,
						]),
				...expectEqual(
					"collapsing restores the original row count and label",
					[recollapsed.rowCount, recollapsed.foldExpanded, recollapsed.foldLabel],
					[collapsed.rowCount, false, "Show 7 unchanged lines"],
				),
			];
		},
	},
	{
		// 390px: the split table scrolls horizontally INSIDE the component; the page never
		// gains a horizontal overflow.
		name: "diff-view-390",
		route: `${BASE}/components/diff-view/`,
		viewport: MOBILE,
		measure: async (page, capture) => {
			await page.locator(DIFF_SPLIT).scrollIntoViewIfNeeded();
			const seen = await page.evaluate(readDiffState, DIFF_SPLIT);
			await capture("split-390", DIFF_SPLIT);
			return seen;
		},
		failures: (seen) => {
			const scrollWidth = Number(seen.scrollWidth);
			const clientWidth = Number(seen.clientWidth);
			return [
				...(scrollWidth > clientWidth
					? []
					: [
							`the split table does not overflow its scroller (scrollWidth ${String(scrollWidth)} ≤ clientWidth ${String(clientWidth)})`,
						]),
				...expectEqual("the page does not scroll horizontally", seen.pageOverflow, false),
			];
		},
	},
	{
		// Anatomy + keyboard: the ramp reaches the top level, the readout follows the roving
		// tab stop, and ArrowRight moves exactly one day right. The tab stop starts on the
		// range's end, so the check steps back a day (ArrowLeft) before the ArrowRight move.
		name: "calendar-heatmap",
		route: `${BASE}/components/calendar-heatmap/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(HEATMAP).scrollIntoViewIfNeeded();
			const rest = await page.evaluate(readHeatState, HEATMAP);
			await pressHeatKey(page, HEATMAP, "ArrowLeft");
			const back = await page.evaluate(readHeatState, HEATMAP);
			await pressHeatKey(page, HEATMAP, "ArrowRight");
			const focused = await page.evaluate(readHeatState, HEATMAP);
			await capture("focused", HEATMAP);
			return { rest, back, focused };
		},
		failures: (seen) => {
			const rest = asRecord(seen.rest);
			const back = asRecord(seen.back);
			const focused = asRecord(seen.focused);
			const counts = asRecord(rest.levelCounts);
			const top = Number(counts["calendar-heatmap-l4"] ?? 0);
			return [
				...expectEqual("the tab stop starts on the demo's last day", rest.roving, "2026-12-17"),
				...(top > 0 ? [] : ["the demo data never reaches the top level (l4)"]),
				...expectEqual("ArrowLeft moves the tab stop one day left", back.roving, "2026-12-16"),
				...expectEqual("ArrowRight moves the tab stop one day right", focused.roving, "2026-12-17"),
				...(typeof focused.readout === "string" && focused.readout.includes(" on ")
					? []
					: ["the readout line lost its 'value on date' shape"]),
			];
		},
	},
	{
		// 390px: a year overflows its OWN scroller while the page stays put, and keyboard focus
		// still moves a day (the scroller reveals the new cell). Same end-of-range dance as the
		// desktop check: back one day, then ArrowRight.
		name: "calendar-heatmap-390",
		route: `${BASE}/components/calendar-heatmap/`,
		viewport: MOBILE,
		measure: async (page, capture) => {
			await page.locator(HEATMAP_YEAR).scrollIntoViewIfNeeded();
			const rest = await page.evaluate(readHeatScroll, HEATMAP_YEAR);
			await pressHeatKey(page, HEATMAP_YEAR, "ArrowLeft");
			const back = await page.evaluate(readHeatState, HEATMAP_YEAR);
			await pressHeatKey(page, HEATMAP_YEAR, "ArrowRight");
			const focused = await page.evaluate(readHeatState, HEATMAP_YEAR);
			const ringVisible = await page.locator(`${HEATMAP_YEAR} .calendar-heatmap-scroll`).evaluate((el) => {
				const day = el.querySelector(":focus-visible");
				if (!day) return false;
				const style = getComputedStyle(day);
				const ring = Number.parseFloat(style.outlineWidth) + Number.parseFloat(style.outlineOffset);
				const cell = day.getBoundingClientRect();
				const box = el.getBoundingClientRect();
				return ring > 0 && cell.left - ring >= box.left && cell.right + ring <= box.left + el.clientWidth;
			});
			await capture("focused", HEATMAP_YEAR);
			return { rest, back, focused, ringVisible };
		},
		failures: (seen) => {
			const rest = asRecord(seen.rest);
			const back = asRecord(seen.back);
			const focused = asRecord(seen.focused);
			const scrollWidth = Number(rest.scrollWidth);
			const clientWidth = Number(rest.clientWidth);
			const pageOverflow = Number(rest.pageOverflow);
			return [
				...(scrollWidth > clientWidth
					? []
					: [
							`the year does not overflow its scroller (scrollWidth ${String(scrollWidth)} ≤ clientWidth ${String(clientWidth)})`,
						]),
				...(pageOverflow <= 1 ? [] : [`the PAGE overflows horizontally by ${String(pageOverflow)}px at 390`]),
				...expectEqual("ArrowLeft moves the tab stop one day left", back.roving, "2026-12-16"),
				...expectEqual("ArrowRight moves the tab stop one day right", focused.roving, "2026-12-17"),
				...expectEqual("the final day's focus ring fits inside the scroller", seen.ringVisible, true),
			];
		},
	},
	{
		name: "scroll-fade",
		route: `${BASE}/css/utilities/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const selector = "#scroll-fade-demo";
			const scroller = page.locator(selector);
			await scroller.scrollIntoViewIfNeeded();
			const read = async (state: string, fraction: number) => {
				await scroller.evaluate((el, progress) => {
					el.scrollTop = (el.scrollHeight - el.clientHeight) * progress;
				}, fraction);
				await settle(page);
				await capture(state, selector);
				return scroller.evaluate((el): Record<string, unknown> => {
					const limit = el.scrollHeight - el.clientHeight;
					const mask = getComputedStyle(el).maskImage;
					return {
						progress: limit > 0 ? Math.round((100 * el.scrollTop) / limit) : null,
						mask,
						upward: mask.includes("to top"),
						transparentStops: mask.match(/rgba\(0, 0, 0, 0\)/g)?.length ?? 0,
					};
				});
			};
			const top = await read("top", 0);
			const middle = await read("middle", 0.5);
			const bottom = await read("bottom", 1);
			await page.setViewportSize(MOBILE);
			const narrow = [await read("top-390", 0), await read("middle-390", 0.5), await read("bottom-390", 1)];
			await scroller.evaluate((el) => {
				el.style.maxHeight = "none";
			});
			await settle(page);
			const fits = await scroller.evaluate((el) => getComputedStyle(el).maskImage);
			await scroller.evaluate((el) => {
				el.style.maxHeight = "8rem";
			});
			const session = await page.context().newCDPSession(page);
			await session.send("Emulation.setEmulatedMedia", {
				features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
			});
			await settle(page);
			const reduced = await scroller.evaluate((el) => getComputedStyle(el).maskImage);
			await session.send("Emulation.setEmulatedMedia", { features: [] });
			await session.detach();
			await page.emulateMedia({ forcedColors: "active" });
			await settle(page);
			const forced = await scroller.evaluate((el) => getComputedStyle(el).maskImage);
			return { top, middle, bottom, narrow, fits, reduced, forced };
		},
		failures: (seen) => {
			const top = asRecord(seen.top);
			const middle = asRecord(seen.middle);
			const bottom = asRecord(seen.bottom);
			return [
				...expectEqual("native scroll progress", [top.progress, middle.progress, bottom.progress], [0, 50, 100]),
				...expectEqual("bottom edge only at the top", [top.upward, top.transparentStops], [true, 1]),
				...expectEqual("both edges in the middle", middle.transparentStops, 2),
				...expectEqual("top edge only at the bottom", [bottom.upward, bottom.transparentStops], [false, 1]),
				...expectEqual("same masks and progress at 390px", seen.narrow, [top, middle, bottom]),
				...expectEqual("no mask when content fits", seen.fits, "none"),
				...expectEqual("no mask with reduced transparency", seen.reduced, "none"),
				...expectEqual("no mask in forced colours", seen.forced, "none"),
			];
		},
	},
	// [anchor: impact-preview]
	...impactPreviewChecks,
	// SettingTrace (1.3.0). Failure triage: a "demo:" line means the fixture no longer shows what
	// it is meant to; a "component:" line means the rendered table is wrong for that fixture.
	{
		name: "setting-trace-source",
		route: `${BASE}/components/setting-trace/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(SETTING_TRACE).scrollIntoViewIfNeeded();
			const wide = await page.evaluate(readSettingTrace, SETTING_TRACE);
			const narrow = await page.evaluate(readSettingTrace, SETTING_TRACE_NARROW);
			await capture("table", `${SETTING_TRACE} .setting-trace-table`);
			return { wide, narrow };
		},
		failures: (seen) => {
			const wide = asRecord(seen.wide);
			const narrow = asRecord(seen.narrow);
			const rows = Array.isArray(wide.rows) ? wide.rows.map(asRecord) : [];
			const [overridden, , source, inherits] = rows;
			const tinted = rows.filter((row) => row.tinted === true).map((row) => row.scope);
			return [
				...expectEqual(
					"demo: the fixture is default/org/team/project in that order",
					rows.map((row) => row.scope),
					["default", "org", "team", "project"],
				),
				...expectEqual(
					"demo: the fixture's statuses are overridden, overridden, source, inherits",
					rows.map((row) => row.status),
					["overridden", "overridden", "source", "inherits"],
				),
				...expectEqual("component: only the source row is tinted", tinted, ["team"]),
				...expectEqual("component: the tint is --primary-tint-active", source.tint, wide.probeTint),
				...expectEqual("component: an overridden value is struck through", overridden.lineThrough, true),
				...expectEqual("component: the source value is not struck through", source.lineThrough, false),
				...expectEqual("component: an inheriting row shows a dash", inherits.value, "—"),
				...expectEqual("component: the footer total is the source value", wide.total, "3"),
				...expectEqual("component: the wide container shows Set by", wide.setByShown, true),
				...expectEqual("demo: the second fixture sits under the 470px query", Number(narrow.width) < 470, true),
				...expectEqual("component: a container under 470px hides Set by", narrow.setByShown, false),
				...expectEqual("component: Status stays in the narrow container", narrow.statusShown, true),
			];
		},
	},
	{
		name: "setting-trace-390",
		route: `${BASE}/components/setting-trace/`,
		viewport: MOBILE,
		measure: async (page, capture) => {
			await page.locator(SETTING_TRACE).scrollIntoViewIfNeeded();
			const first = await page.evaluate(readSettingTrace, SETTING_TRACE);
			const second = await page.evaluate(readSettingTrace, SETTING_TRACE_NARROW);
			const pageOverflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
			);
			await capture("table", `${SETTING_TRACE} .setting-trace-table`);
			return { first, second, pageOverflow };
		},
		failures: (seen) => {
			const first = asRecord(seen.first);
			const second = asRecord(seen.second);
			return [
				...[first, second].flatMap((trace, index) => [
					...expectEqual(`component: demo ${String(index + 1)} hides Set by at 390`, trace.setByShown, false),
					...expectEqual(`component: demo ${String(index + 1)} keeps Status at 390`, trace.statusShown, true),
					...(Number(trace.scrollWidth) <= Number(trace.clientWidth)
						? []
						: [
								`component: demo ${String(index + 1)} overflows its box (scrollWidth ${String(trace.scrollWidth)} > clientWidth ${String(trace.clientWidth)})`,
							]),
				]),
				...(Number(seen.pageOverflow) <= 1
					? []
					: [`component: the PAGE overflows horizontally by ${String(seen.pageOverflow)}px`]),
			];
		},
	},
	...otpChecks,
	...hoverCardChecks,
];

// --- OverlapFinder checks (1.3.0, task 6.1) ------------------------------------
// Failure prefixes say whose fault it is: [demo] = the fixture no longer shows what the check pins
// (see test/overlap-demo.test.ts), [component] = geometry or visibility the CSS/markup got wrong,
// [check] = this measurement itself.

const OVERLAP = "#overlap-finder-demo";
const OVERLAP_NONE = "#overlap-finder-none-demo";

type OverlapBoxRead = { cssStart: number; cssSize: number; dLeft: number; dWidth: number };

type OverlapRead = {
	bands: OverlapBoxRead[];
	proposal: (OverlapBoxRead & { insideBand: boolean; pill: string; pillHitsLabel: string[] }) | null;
	badge: string;
	badgeClass: string;
};

/** Every band and the proposal box against the lane column and their own css vars (runs in the page). */
const readOverlap = (scope: string): OverlapRead => {
	const root = document.querySelector(scope);
	const column = root?.querySelector(".overlap-axis-cell")?.getBoundingClientRect();
	const read = (el: HTMLElement): OverlapBoxRead => {
		const cssStart = Number.parseFloat(el.style.getPropertyValue("--time-axis-at"));
		const cssSize = Number.parseFloat(el.style.getPropertyValue("--overlap-size"));
		const box = el.getBoundingClientRect();
		return {
			cssStart,
			cssSize,
			dLeft: box.left - ((column?.left ?? Number.NaN) + (cssStart / 100) * (column?.width ?? Number.NaN)),
			dWidth: box.width - (cssSize / 100) * (column?.width ?? Number.NaN),
		};
	};
	const bandEls = [...(root?.querySelectorAll<HTMLElement>(".overlap-band") ?? [])];
	const proposalEl = root?.querySelector<HTMLElement>(".overlap-proposal") ?? null;
	const pillEl = root?.querySelector<HTMLElement>(".overlap-proposal-label") ?? null;
	const badge = root?.querySelector(".badge");
	const proposalBox = proposalEl?.getBoundingClientRect();
	const pillBox = pillEl?.getBoundingClientRect();
	const labelHits = [...(root?.querySelectorAll<HTMLElement>(".overlap-axis-wide .time-axis-tick") ?? [])].flatMap(
		(tick) => {
			const label = tick.querySelector<HTMLElement>(".time-axis-label");
			if (!label || !pillBox) return [];
			const colour = getComputedStyle(label).color;
			if (colour === "rgba(0, 0, 0, 0)" || colour === "transparent") return [];
			const box = label.getBoundingClientRect();
			const overlaps =
				box.left < pillBox.right && box.right > pillBox.left && box.top < pillBox.bottom && box.bottom > pillBox.top;
			return overlaps ? [label.textContent] : [];
		},
	);
	return {
		bands: bandEls.map(read),
		proposal:
			proposalEl && proposalBox
				? {
						...read(proposalEl),
						insideBand: bandEls.some((band) => {
							const box = band.getBoundingClientRect();
							return (
								proposalBox.left >= box.left - 0.5 &&
								proposalBox.right <= box.right + 0.5 &&
								proposalBox.top >= box.top - 0.5 &&
								proposalBox.bottom <= box.bottom + 0.5
							);
						}),
						pill: pillEl?.textContent ?? "",
						pillHitsLabel: labelHits,
					}
				: null,
		badge: badge?.textContent ?? "",
		badgeClass: badge?.className ?? "",
	};
};

type OverlapNarrowRead = {
	pageOverflow: number;
	wideAxis: string;
	narrowAxis: string;
	localLabelsShown: number;
	lastNamesShown: number;
	placesShown: number;
	visibleAxisLabels: string[];
};

/** What the narrow container hides, by computed display / colour (runs in the page). */
const readOverlapNarrow = (scope: string): OverlapNarrowRead => {
	const root = document.querySelector(scope);
	const shown = (selector: string): number =>
		[...(root?.querySelectorAll<HTMLElement>(selector) ?? [])].filter((el) => getComputedStyle(el).display !== "none")
			.length;
	const axis = (name: string): string => {
		const el = root?.querySelector(name);
		return el ? getComputedStyle(el).display : "missing";
	};
	const visibleAxisLabels = [
		...(root?.querySelectorAll<HTMLElement>(".overlap-axis-narrow .time-axis-tick") ?? []),
	].flatMap((tick) => {
		const label = tick.querySelector<HTMLElement>(".time-axis-label");
		if (!label || getComputedStyle(label).color === "rgba(0, 0, 0, 0)") return [];
		return [label.textContent];
	});
	return {
		pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
		wideAxis: axis(".overlap-axis-wide"),
		narrowAxis: axis(".overlap-axis-narrow"),
		localLabelsShown: shown(".overlap-local"),
		lastNamesShown: shown(".overlap-last"),
		placesShown: shown(".overlap-place"),
		visibleAxisLabels,
	};
};

type OverlapNoneRead = {
	badge: string;
	badgeClass: string;
	bands: number;
	proposals: number;
	lanes: number;
	summary: string;
};

const readOverlapNone = (scope: string): OverlapNoneRead => {
	const root = document.querySelector(scope);
	const badge = root?.querySelector(".badge");
	return {
		badge: badge?.textContent ?? "",
		badgeClass: badge?.className ?? "",
		bands: root?.querySelectorAll(".overlap-band").length ?? -1,
		proposals: root?.querySelectorAll(".overlap-proposal").length ?? -1,
		lanes: root?.querySelectorAll("ul.overlap-lanes > li").length ?? -1,
		summary: root?.querySelector("p.sr-only")?.textContent ?? "",
	};
};

const overlapBoxFailures = (label: string, box: OverlapBoxRead): string[] =>
	Math.abs(box.dLeft) <= 1 && Math.abs(box.dWidth) <= 1
		? []
		: [
				`[component] ${label} is off its css vars by ${String(box.dLeft)} / ${String(box.dWidth)}px (start ${String(box.cssStart)}%, size ${String(box.cssSize)}%)`,
			];

const overlapFinderChecks: Check[] = [
	{
		// Each band's box matches spanPercent of the shared windows (13:30–14:00 and 14:30–16:00 of
		// 06–24 UTC) within 1px, and the proposal box (14:30–15:15, inside the second window) lies
		// inside a band. The pill must not sit on top of a visible axis label.
		name: "overlap-finder-bands",
		route: `${BASE}/components/overlap-finder/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(OVERLAP).scrollIntoViewIfNeeded();
			await settle(page);
			const seen = await page.evaluate(readOverlap, OVERLAP);
			await capture("proposal", OVERLAP);
			return { seen };
		},
		failures: (result) => {
			const seen = result.seen as OverlapRead;
			return [
				...expectEqual(
					"[demo] shared windows as band vars (start, size)",
					seen.bands.map((band) => [band.cssStart, band.cssSize]),
					[
						[41.6667, 2.7778],
						[47.2222, 8.3333],
					],
				),
				...seen.bands.flatMap((band, i) => overlapBoxFailures(`band ${String(i)}`, band)),
				...(seen.proposal === null
					? ["[component] no proposal box drawn (the demo's first slot is 14:30–15:15)"]
					: [
							...expectEqual(
								"[demo] proposal vars (start, size)",
								[seen.proposal.cssStart, seen.proposal.cssSize],
								[47.2222, 4.1667],
							),
							...overlapBoxFailures("proposal", seen.proposal),
							...(seen.proposal.insideBand ? [] : ["[component] the proposal box is not inside a band"]),
							...expectEqual("[demo] pill text", seen.proposal.pill, "14:30–15:15"),
							...expectEqual("[component] axis labels under the pill", seen.proposal.pillHitsLabel, []),
						]),
				...expectEqual("[demo] badge", seen.badge, "2h shared"),
			];
		},
	},
	{
		// 390px: the narrow container swaps to the 3.5 h axis, hides the in-bar local labels, the
		// last names and the places, and the page itself never overflows.
		name: "overlap-finder-390",
		route: `${BASE}/components/overlap-finder/`,
		viewport: MOBILE,
		measure: async (page, capture) => {
			await page.locator(OVERLAP).scrollIntoViewIfNeeded();
			await settle(page);
			const seen = await page.evaluate(readOverlapNarrow, OVERLAP);
			await capture("narrow", OVERLAP);
			return { seen };
		},
		failures: (result) => {
			const seen = result.seen as OverlapNarrowRead;
			return [
				...(seen.pageOverflow <= 1
					? []
					: [`[component] the PAGE overflows horizontally by ${String(seen.pageOverflow)}px at 390`]),
				...expectEqual("[component] wide axis hidden (narrow container query did not match?)", seen.wideAxis, "none"),
				...expectEqual("[component] narrow axis shown", seen.narrowAxis === "none", false),
				...expectEqual("[component] in-bar local labels hidden", seen.localLabelsShown, 0),
				...expectEqual("[component] last names hidden", seen.lastNamesShown, 0),
				...expectEqual("[component] places hidden", seen.placesShown, 0),
				...expectEqual(
					"[component] labels within 3.5 h of the proposal turn transparent (12, 15, 18)",
					seen.visibleAxisLabels,
					["06", "09", "21", "24"],
				),
			];
		},
	},
	{
		// The fixture whose required lanes never meet: the warning badge, no band, no proposal.
		name: "overlap-finder-none",
		route: `${BASE}/components/overlap-finder/`,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(OVERLAP_NONE).scrollIntoViewIfNeeded();
			await settle(page);
			const seen = await page.evaluate(readOverlapNone, OVERLAP_NONE);
			await capture("none", OVERLAP_NONE);
			return { seen };
		},
		failures: (result) => {
			const seen = result.seen as OverlapNoneRead;
			return [
				...expectEqual("[component] badge text", seen.badge, "No shared time"),
				...expectEqual("[component] warning badge", seen.badgeClass.includes("badge-warning"), true),
				...expectEqual("[component] bands drawn", seen.bands, 0),
				...expectEqual("[component] proposals drawn", seen.proposals, 0),
				...expectEqual("[demo] lanes in the fixture", seen.lanes, 3),
				...expectEqual("[component] summary", seen.summary, "No time is shared by everyone required."),
			];
		},
	},
];
CHECKS.push(...overlapFinderChecks);

const SETTING_TRACE = "#setting-trace-demo";
const SETTING_TRACE_NARROW = "#setting-trace-narrow-demo";

/** One SettingTrace demo section: per-row status, tint, strikethrough, plus the container-query state. */
function readSettingTrace(scope: string): Record<string, unknown> {
	const root = document.querySelector(`${scope} .setting-trace`);
	if (!root) return { missing: true };
	const probe = document.createElement("span");
	probe.style.background = "var(--primary-tint-active)";
	root.append(probe);
	const probeTint = getComputedStyle(probe).backgroundColor;
	probe.remove();
	const shown = (selector: string): boolean => {
		const el = root.querySelector(selector);
		return el !== null && getComputedStyle(el).display !== "none";
	};
	const rows = [...root.querySelectorAll("tbody tr")].map((row) => {
		const value = row.querySelector(".setting-trace-value");
		const tint = getComputedStyle(row.querySelector("th") ?? row).backgroundColor;
		return {
			scope: row.querySelector(".setting-trace-scope")?.textContent ?? null,
			status: row.getAttribute("data-status"),
			value: value?.textContent ?? null,
			tint,
			tinted: tint === probeTint,
			lineThrough: value ? getComputedStyle(value).textDecorationLine.includes("line-through") : false,
		};
	});
	return {
		rows,
		probeTint,
		total: root.querySelector("tfoot .setting-trace-value")?.textContent ?? null,
		setByShown: shown("thead .setting-trace-setby") && shown("tbody .setting-trace-setby"),
		statusShown: shown("thead th:last-child") && shown("tbody .setting-trace-status"),
		width: root.getBoundingClientRect().width,
		scrollWidth: root.scrollWidth,
		clientWidth: root.clientWidth,
	};
}

// --- Confirm-with-a-code recipe (1.3.0, task 7.1) -----------------------------------
// Native state only: document.activeElement, the input's selection, the Verify button's `disabled`
// property and the aria-describedby target. The demo's fake verifier accepts 482916.

const CODE_ROUTE = `${BASE}/patterns/modals/`;
const CODE_DEMO = "#confirm-with-code-demo";
const CODE_DIALOG = "dialog[open][role='alertdialog']";
const CODE_SCOPE = { dialog: CODE_DIALOG, demo: CODE_DEMO };

type CodeDialogRead = {
	open: boolean;
	focusId: string | null;
	focusIsVerify: boolean;
	value: string | null;
	selection: [number, number];
	verifyDisabled: boolean | null;
	invalid: string | null;
	describedText: string | null;
	describedVisible: boolean;
	alertText: string | null;
	removedLines: number;
	applyDisabled: boolean;
};

/** The recipe's dialog and page state (runs in the page). */
const readCodeDialog = (scope: { dialog: string; demo: string }): CodeDialogRead => {
	const dialog = document.querySelector(scope.dialog);
	const input = dialog?.querySelector<HTMLInputElement>("#confirm-code-input") ?? null;
	const verify = dialog?.querySelector<HTMLButtonElement>(".btn-primary") ?? null;
	const describedId = input?.getAttribute("aria-describedby") ?? null;
	const described = describedId === null ? null : document.getElementById(describedId);
	const rect = described?.getBoundingClientRect();
	const active = document.activeElement;
	const apply = [...document.querySelectorAll<HTMLButtonElement>(`${scope.demo} .btn`)].find(
		(button) => button.textContent.trim() === "Apply change",
	);
	return {
		open: dialog !== null,
		focusId: active?.id ?? null,
		focusIsVerify: verify !== null && active === verify,
		value: input?.value ?? null,
		selection: [input?.selectionStart ?? -1, input?.selectionEnd ?? -1],
		verifyDisabled: verify?.disabled ?? null,
		invalid: input?.getAttribute("aria-invalid") ?? null,
		describedText: described?.textContent.trim() ?? null,
		describedVisible: rect !== undefined && rect.width > 0 && rect.height > 0,
		alertText: dialog?.querySelector("[role='alert']")?.textContent.trim() ?? null,
		removedLines: document.querySelectorAll(`${scope.demo} .diff-line-removed`).length,
		applyDisabled: apply?.disabled ?? false,
	};
};

const confirmWithCodeChecks: Check[] = [
	{
		name: "confirm-with-code",
		route: CODE_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(CODE_DEMO).scrollIntoViewIfNeeded();
			await page.locator(CODE_DEMO).getByRole("button", { name: "Apply change" }).click();
			await page.locator(CODE_DIALOG).waitFor({ state: "visible" });
			await settle(page);
			const opened = await page.evaluate(readCodeDialog, CODE_SCOPE);
			await capture("open", CODE_DIALOG);

			await page.keyboard.type("11111");
			await settle(page);
			const partial = await page.evaluate(readCodeDialog, CODE_SCOPE);
			await page.keyboard.type("1");
			await settle(page);
			const full = await page.evaluate(readCodeDialog, CODE_SCOPE);

			await page.keyboard.press("Enter");
			await page.locator(`${CODE_DIALOG} [role='alert']`).waitFor({ state: "visible" });
			await settle(page);
			const wrong = await page.evaluate(readCodeDialog, CODE_SCOPE);
			await capture("wrong", CODE_DIALOG);

			await page.keyboard.type("482916");
			await settle(page);
			await page.keyboard.press("Enter");
			await page.locator(CODE_DIALOG).waitFor({ state: "hidden" });
			await page.locator(".toast", { hasText: "Access updated" }).waitFor({ state: "visible" });
			await settle(page);
			const applied = await page.evaluate(readCodeDialog, CODE_SCOPE);
			await capture("applied", CODE_DEMO);
			return { opened, partial, full, wrong, applied };
		},
		failures: (seen) => {
			const opened = seen.opened as CodeDialogRead;
			const partial = seen.partial as CodeDialogRead;
			const full = seen.full as CodeDialogRead;
			const wrong = seen.wrong as CodeDialogRead;
			const applied = seen.applied as CodeDialogRead;
			return [
				...expectEqual("opened: the dialog is open", opened.open, true),
				...expectEqual("opened: focus starts in the code field", opened.focusId, "confirm-code-input"),
				...expectEqual("opened: Verify is disabled with no code", opened.verifyDisabled, true),
				...expectEqual("partial: five digits typed", partial.value, "11111"),
				...expectEqual("partial: Verify stays disabled", partial.verifyDisabled, true),
				...expectEqual("full: six digits typed", full.value, "111111"),
				...expectEqual("full: Verify is enabled", full.verifyDisabled, false),
				...expectEqual("wrong: focus is back in the code field", wrong.focusId, "confirm-code-input"),
				...expectEqual("wrong: focus is not on Verify", wrong.focusIsVerify, false),
				...expectEqual("wrong: the code is selected for retyping", wrong.selection, [0, 6]),
				...expectEqual("wrong: the field is aria-invalid", wrong.invalid, "true"),
				...(wrong.alertText !== null && wrong.alertText.includes("didn't match")
					? []
					: [`wrong: the alert region says ${JSON.stringify(wrong.alertText)}, expected the mismatch message`]),
				...expectEqual("wrong: aria-describedby resolves to the alert text", wrong.describedText, wrong.alertText),
				...expectEqual("wrong: the linked error text is visible", wrong.describedVisible, true),
				...expectEqual("applied: the dialog is closed", applied.open, false),
				...expectEqual("applied: the preview has no one losing access", applied.removedLines, 0),
				...expectEqual("applied: Apply change is disabled", applied.applyDisabled, true),
			];
		},
	},
];
CHECKS.push(...confirmWithCodeChecks);

// --- CommentThread checks (1.4.0) -------------------------------------------------
// Failure prefixes: [component] the library is wrong, [demo] the docs demo isn't set up as the
// check needs, [check] the probe itself can't prove anything.

const CT_ROUTE = `${BASE}/components/comment-thread/`;
const CT_BLOG = "#comment-thread-blog";
const CT_BOOKING = "#comment-thread-booking";
const CT_FAILING = "#comment-thread-failing";
const CT_ALERT = "dialog[open][role='alertdialog']";
const CT_OUTER = "dialog[open]:not([role='alertdialog'])";
// Starlight's theme picker also uses `.dropdown-menu`, hidden; only the library's has the role.
const CT_MENU = ".dropdown-menu[role='menu']";

// The reduced-motion reset gives every element a 0.01ms transition, so a computed style read in the
// same task as a change still shows the old value. Probes that restyle and measure turn it off.
const ctNoTransitions = (page: Page) => page.addStyleTag({ content: "* { transition: none !important; }" });

const ctArticle = (scope: string, id: string) => `${scope} article[data-comment-id="${id}"]`;
const ctItem = (scope: string, id: string) =>
	`${scope} .comment-thread-item:has(> .comment-thread-row > article[data-comment-id="${id}"])`;
const ctBox = (scope: string, id: string) => `${ctItem(scope, id)} > .comment-thread-row > .comment-thread-editor`;

type CtKind = "component" | "demo" | "check";

const ctWant = (kind: CtKind, label: string, actual: unknown, expected: unknown): string[] =>
	expectEqual(`[${kind}] ${label}`, actual, expected);

const ctNear = (kind: CtKind, label: string, actual: unknown, expected: number, tolerance = 0.5): string[] =>
	typeof actual === "number" && Math.abs(actual - expected) <= tolerance
		? []
		: [`[${kind}] ${label}: got ${JSON.stringify(actual)}, expected ${String(expected)} ±${String(tolerance)}`];

type CtState = {
	focus: string | null;
	focusInBox: boolean;
	value: string | null;
	caret: [number, number];
	readOnly: boolean | null;
	caption: string | null;
	guides: string[];
	send: string | null;
	sendName: string | null;
	sendDisabled: boolean | null;
	cancel: boolean;
	sending: string | null;
	alert: string | null;
	alertShown: boolean;
	described: string | null;
	sameField: boolean;
	status: string | null;
};

/** One reply or new-comment box, plus where focus is. `box` may match nothing once it closed. */
const readCtBox = (input: { scope: string; box: string }): CtState => {
	const box = document.querySelector(input.box);
	const field = box?.querySelector("textarea") ?? null;
	const send = box?.querySelector<HTMLButtonElement>(".comment-thread-send") ?? null;
	const alert = box?.querySelector<HTMLElement>(".comment-thread-alert") ?? null;
	const described = field?.getAttribute("aria-describedby") ?? null;
	const active = document.activeElement;
	const owner = active?.closest("article")?.getAttribute("data-comment-id") ?? null;
	const name = (): string | null => {
		if (active === null || active === document.body) return "body";
		if (active instanceof HTMLTextAreaElement) return "textarea";
		if (active.tagName === "ARTICLE") return `article:${owner ?? ""}`;
		const kind = [...active.classList].find((c) => c.startsWith("comment-thread-"));
		return `${kind?.slice("comment-thread-".length) ?? active.tagName.toLowerCase()}:${owner ?? ""}`;
	};
	return {
		focus: name(),
		focusInBox: box?.contains(active) ?? false,
		value: field?.value ?? null,
		caret: [field?.selectionStart ?? -1, field?.selectionEnd ?? -1],
		readOnly: field?.readOnly ?? null,
		caption: box?.querySelector(".form-field-label")?.textContent ?? null,
		guides: [...(box?.parentElement?.querySelectorAll(".tree-guides > span") ?? [])].map((span) => span.className),
		send: send?.textContent.trim() ?? null,
		sendName: send?.getAttribute("aria-label") ?? null,
		sendDisabled: send?.disabled ?? null,
		cancel: box?.querySelector(".comment-thread-cancel") !== null && box !== null,
		sending: box?.querySelector(".comment-thread-sending")?.textContent ?? null,
		alert: alert?.textContent ?? null,
		alertShown: (alert?.getClientRects().length ?? 0) > 0,
		described: described === null ? null : (document.getElementById(described)?.textContent ?? null),
		sameField: field !== null && field.dataset.probe === "kept",
		status: document.querySelector(`${input.scope} .comment-thread [role="status"]`)?.textContent ?? null,
	};
};

const ctState = (page: Page, scope: string, box: string) => page.evaluate(readCtBox, { scope, box });

/** Tags the field, so a later read can tell the same node from a rebuilt one. */
const ctTag = (page: Page, box: string) =>
	page.locator(`${box} textarea`).evaluate((field: HTMLElement) => {
		field.dataset.probe = "kept";
	});

type CtGuide = {
	id: string;
	level: number;
	kinds: string[];
	expected: string[];
	visible: number;
	elbowGap: number | null;
	shortfall: number;
	bylineHeight: number;
};

/** Guide classes, elbow height and rail height for every comment on screen. */
const readCtGuides = (scope: string): CtGuide[] => {
	const items = [...document.querySelectorAll(`${scope} li.comment-thread-item`)];
	const articles = [...document.querySelectorAll(`${scope} article[data-comment-id]`)];
	return articles
		.filter((el) => el.getClientRects().length > 0)
		.map((article) => {
			// Document order puts ancestors first; the top-level one draws no rail.
			const levels = items.filter((li) => li.contains(article)).slice(1);
			const row = article.parentElement as HTMLElement;
			const spans = [...row.querySelectorAll(".tree-guides > span")];
			const onScreen = spans.filter((span) => span.getClientRects().length > 0);
			const elbow = spans.at(-1);
			const title = article.querySelector(".comment-thread-author, .comment-thread-deleted");
			const range = document.createRange();
			if (title !== null) range.selectNodeContents(title);
			const line = range.getClientRects().item(0);
			const elbowGap =
				elbow === undefined || !onScreen.includes(elbow) || line === null
					? null
					: elbow.getBoundingClientRect().top +
						Number.parseFloat(getComputedStyle(elbow, "::after").top) +
						0.5 -
						(line.top + line.height / 2);
			return {
				id: article.getAttribute("data-comment-id") ?? "",
				level: levels.length,
				kinds: spans.map(
					(span) => [...span.classList].find((c) => c.startsWith("tree-guide-"))?.slice("tree-guide-".length) ?? "",
				),
				expected: levels.map((li, index) => {
					const next = li.nextElementSibling;
					const last = next === null || next.classList.contains("comment-thread-back-item");
					if (index === levels.length - 1) return last ? "corner" : "tee";
					return last ? "empty" : "line";
				}),
				visible: onScreen.length,
				elbowGap,
				shortfall: Math.max(
					0,
					...onScreen.map((span) => Math.abs(row.getBoundingClientRect().height - span.getBoundingClientRect().height)),
				),
				bylineHeight: article.querySelector(".comment-thread-byline")?.getBoundingClientRect().height ?? 0,
			};
		});
};

const ctGuideFailures = (label: string, rows: CtGuide[], modulus: number): string[] =>
	rows.flatMap((row) => [
		...ctWant("component", `${label} ${row.id}: guide classes`, row.kinds, row.expected),
		...ctWant("component", `${label} ${row.id}: guides on screen`, row.visible, row.level % modulus),
		...(row.elbowGap === null
			? []
			: ctNear("component", `${label} ${row.id}: elbow to first line`, row.elbowGap, 0, 1)),
		...ctNear("component", `${label} ${row.id}: rails short of the row`, row.shortfall, 0),
	]);

type CtTint = {
	nameInset: number;
	moreInset: number;
	edgeGap: number;
	controlsGap: number;
	background: string;
	othersTinted: number;
	overflow: number;
};

/** Where the tint's edges fall for one entry, and whether anything else is tinted with it. */
const readCtTint = (input: { scope: string; id: string }): CtTint => {
	const thread = document.querySelector(`${input.scope} .comment-thread`) as HTMLElement;
	const article = thread.querySelector(`article[data-comment-id="${input.id}"]`) as HTMLElement;
	const box = article.getBoundingClientRect();
	const author = (article.querySelector(".comment-thread-author") as HTMLElement).getBoundingClientRect();
	const more = (article.querySelector(".comment-thread-more") as HTMLElement).getBoundingClientRect();
	const controls = (article.querySelector(".comment-thread-controls") as HTMLElement).getBoundingClientRect();
	const clear = "rgba(0, 0, 0, 0)";
	return {
		nameInset: author.left - box.left,
		moreInset: box.right - more.right,
		edgeGap: thread.getBoundingClientRect().right - box.right,
		controlsGap: controls.left - author.right,
		background: getComputedStyle(article).backgroundColor,
		othersTinted: [...thread.querySelectorAll("article")].filter(
			(other) => other !== article && getComputedStyle(other).backgroundColor !== clear,
		).length,
		overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
};

const ctTintFailures = (label: string, tint: CtTint): string[] => [
	...ctNear("component", `${label}: tint left of the name`, tint.nameInset, 8),
	...ctNear("component", `${label}: tint right of More`, tint.moreInset, 8),
	...ctNear("component", `${label}: tint edge to the component's edge`, tint.edgeGap, 0),
	...ctWant("component", `${label}: the entry is tinted`, tint.background !== "rgba(0, 0, 0, 0)", true),
	...ctWant("component", `${label}: other entries tinted`, tint.othersTinted, 0),
	...ctWant("component", `${label}: sideways page scroll`, tint.overflow, 0),
];

type CtLayout = {
	threadWidth: number;
	continues: number;
	targets: Record<string, string>;
	lines: string[];
	indentOfDeepest: number;
	expanded: string | null;
	continueText: string | null;
	sectionShown: boolean;
	sectionInset: number | null;
	focus: string | null;
	overflow: number;
};

/** What a width shows of Maya's thread: Continue controls, "Replying to" lines and section rules. */
const readCtLayout = (scope: string): CtLayout => {
	const thread = document.querySelector(`${scope} .comment-thread`) as HTMLElement;
	const shown = (el: Element) => thread.contains(el) && el.getClientRects().length > 0;
	const continueButton = thread.querySelector('article[data-comment-id="ana"] .comment-thread-continue');
	const section = continueButton ? document.getElementById(continueButton.getAttribute("aria-controls") ?? "") : null;
	const first = section?.querySelector("article") ?? null;
	const deepest = thread.querySelector('article[data-comment-id="alexandra"]');
	const active = document.activeElement;
	const owner = active?.closest("article")?.getAttribute("data-comment-id") ?? "";
	const kind = [...(active?.classList ?? [])].find((c) => c.startsWith("comment-thread-"));
	return {
		threadWidth: thread.getBoundingClientRect().width,
		continues: [...thread.querySelectorAll(".comment-thread-continue")].filter(shown).length,
		targets: Object.fromEntries(
			[...thread.querySelectorAll(".comment-thread-target")]
				.filter(shown)
				.map((el) => [el.closest("article")?.getAttribute("data-comment-id") ?? "", el.textContent]),
		),
		lines: [...thread.querySelectorAll(".comment-thread-replies")]
			.filter(shown)
			.map((list) => [getComputedStyle(list).borderTopWidth, getComputedStyle(list).borderBottomWidth].join("/"))
			.filter((widths) => widths !== "0px/0px"),
		indentOfDeepest: [...(deepest?.parentElement?.querySelectorAll(".tree-guides > span") ?? [])].filter(shown).length,
		expanded: continueButton?.getAttribute("aria-expanded") ?? null,
		continueText: continueButton?.querySelector(".btn-label > span:not(.sr-only)")?.textContent ?? null,
		sectionShown: section !== null && shown(section),
		sectionInset:
			first === null || !shown(first) ? null : first.getBoundingClientRect().left - thread.getBoundingClientRect().left,
		focus: `${kind?.slice("comment-thread-".length) ?? active?.tagName.toLowerCase() ?? ""}:${owner}`,
		overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
};

type CtRect = { name: string; x: number; y: number; w: number; h: number };

type CtTap = {
	rects: CtRect[];
	linkUnderReply: boolean;
	linkHitUnderReply: boolean;
	linkHitUnderMore: boolean;
	linkOverFoot: boolean;
	linkHitOverFoot: boolean;
	replyExtends: boolean;
};

const CT_WRAPPING_LINK =
	"see the full seat and room plan for the day of your visit and how to get to us by bus or by car and where to park and how to pay if you are not on the list yet";

/** Probes the link's edges next to Reply, More and the foot button (runs in the page). */
const readCtTap = (input: { scope: string; label: string }): CtTap => {
	const article = document.querySelector(`${input.scope} article[data-comment-id="lena"]`) as HTMLElement;
	const find = (selector: string) => article.querySelector(selector) as HTMLElement;
	// The probe needs a link that starts on the body's first line, runs under Reply and More and
	// wraps down to the foot button, so it makes the body one long link itself.
	const anchor = find(".comment-thread-body a");
	anchor.textContent = input.label;
	anchor.parentElement?.replaceChildren(anchor);
	article.scrollIntoView({ block: "center" });
	const reply = find(".comment-thread-reply").getBoundingClientRect();
	const more = find(".comment-thread-more").getBoundingClientRect();
	const foot = find(".comment-thread-foot").getBoundingClientRect();
	const link = find(".comment-thread-body a");
	const lines = [...link.getClientRects()];
	const first = lines.at(0) as DOMRect;
	const last = lines.at(-1) as DOMRect;
	const hit = (el: Element, x: number, y: number) => {
		const top = document.elementFromPoint(x, y);
		return top !== null && article.contains(top) && el.contains(top);
	};
	const under = (control: DOMRect) => Math.min(control.left + control.width / 2, first.right - 2);
	const frame = article.getBoundingClientRect();
	return {
		rects: [".comment-thread-reply", ".comment-thread-more", ".comment-thread-foot"].map((selector) => {
			const rect = find(selector).getBoundingClientRect();
			return { name: selector, x: rect.x - frame.x, y: rect.y - frame.y, w: rect.width, h: rect.height };
		}),
		linkUnderReply: under(reply) > reply.left && under(more) > more.left,
		linkHitUnderReply: hit(link, under(reply), first.top + 2),
		linkHitUnderMore: hit(link, under(more), first.top + 2),
		linkOverFoot: Math.max(foot.left + 4, last.left + 2) < Math.min(foot.right, last.right),
		linkHitOverFoot: hit(link, Math.max(foot.left + 4, last.left + 2), last.bottom - 2),
		replyExtends: hit(find(".comment-thread-reply"), reply.left + reply.width / 2, reply.top - 3),
	};
};

type CtBox = { left: number; top: number; right: number; bottom: number; width: number; height: number };

const readCtMenu = (selector: string): CtBox | null => {
	const menu = document.querySelector(selector);
	if (menu === null) return null;
	const box = menu.getBoundingClientRect();
	return {
		left: box.left,
		top: box.top,
		right: window.innerWidth - box.right,
		bottom: window.innerHeight - box.bottom,
		width: box.width,
		height: box.height,
	};
};

type CtDelete = {
	dialog: boolean;
	outer: boolean;
	menu: boolean;
	focusText: string | null;
	focus: string | null;
	description: string | null;
	body: string | null;
	author: boolean;
	replyShown: boolean;
	confirmOnTop: boolean;
};

const readCtDelete = (input: { scope: string; dialog: string; outer: string; menu: string }): CtDelete => {
	const dialog = document.querySelector(input.dialog);
	const article = document.querySelector(`${input.scope} article[data-comment-id="lena"]`);
	const active = document.activeElement;
	const confirm = [...(dialog?.querySelectorAll("button") ?? [])].find((b) => b.textContent.trim() === "Delete");
	const rect = confirm?.getBoundingClientRect();
	const top = rect ? document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) : null;
	const reply = document.querySelector(`${input.scope} article[data-comment-id="theo"]`);
	return {
		dialog: dialog !== null,
		outer: document.querySelector(input.outer) !== null,
		menu: document.querySelector(input.menu) !== null,
		focusText: active instanceof HTMLButtonElement ? active.textContent.trim() : null,
		focus: active?.getAttribute("data-comment-id") ?? null,
		description: dialog?.querySelector(".alert-dialog-description")?.textContent ?? null,
		body: article?.querySelector(".comment-thread-deleted")?.textContent ?? null,
		author: article?.querySelector(".comment-thread-author") != null,
		replyShown: (reply?.getClientRects().length ?? 0) > 0,
		confirmOnTop: confirm !== undefined && top !== null && confirm.contains(top),
	};
};

const ctReadDelete = (page: Page, scope: string) =>
	page.evaluate(readCtDelete, { scope, dialog: CT_ALERT, outer: CT_OUTER, menu: CT_MENU });

const ctOpenDelete = async (page: Page, scope: string) => {
	await page.locator(`${ctArticle(scope, "lena")} .comment-thread-more`).click();
	await page.getByRole("menuitem", { name: "Delete comment…" }).click();
	await page.locator(CT_ALERT).waitFor({ state: "visible" });
	await settle(page);
};

const ctConfirmDelete = async (page: Page, scope: string) => {
	await page.locator(CT_ALERT).getByRole("button", { name: "Delete" }).click();
	await page.locator(CT_ALERT).waitFor({ state: "detached" });
	await page.locator(`${ctArticle(scope, "lena")} .comment-thread-deleted`).waitFor({ state: "visible" });
	await settle(page);
};

const ctDeletedFailures = (label: string, seen: CtDelete): string[] => [
	...ctWant("component", `${label}: text`, seen.body, "Comment deleted"),
	...ctWant("component", `${label}: focus on the same comment`, seen.focus, "lena"),
	...ctWant("component", `${label}: author gone`, seen.author, false),
	...ctWant("component", `${label}: replies still visible`, seen.replyShown, true),
];

type CtPaint = {
	scheme: string;
	text: string;
	wantText: string;
	author: string;
	wantAuthor: string;
	tint: string;
	wantTint: string;
	danger: string | null;
	wantDanger: string;
};

const readCtPaint = (scope: string): CtPaint => {
	const thread = document.querySelector(`${scope} .comment-thread`) as HTMLElement;
	const article = thread.querySelector('article[data-comment-id="lena"]') as HTMLElement;
	const probe = document.createElement("span");
	thread.append(probe);
	const of = (value: string) => {
		probe.style.color = value;
		return getComputedStyle(probe).color;
	};
	const item = document.querySelector('.dropdown-item[data-tone="error"]');
	const seen = {
		scheme: getComputedStyle(document.documentElement).colorScheme,
		text: getComputedStyle(article.querySelector(".comment-thread-body") as HTMLElement).color,
		wantText: of("var(--fg-muted)"),
		author: getComputedStyle(article.querySelector(".comment-thread-author") as HTMLElement).color,
		wantAuthor: of("var(--fg)"),
		tint: getComputedStyle(article).backgroundColor,
		wantTint: of("var(--bg-alt)"),
		danger: item === null ? null : getComputedStyle(item).color,
		wantDanger: of("var(--error-fg)"),
	};
	probe.remove();
	return seen;
};

type CtPlain = {
	bodies: number;
	prose: number;
	sizes: string[];
	wantSize: string;
	spacing: number;
	spilled: number;
	hidden: number;
	overflow: number;
};

/** Takes `.prose` off every body (what not loading prose.css leaves) and reads what remains. */
const readCtPlain = (scope: string): CtPlain => {
	const thread = document.querySelector(`${scope} .comment-thread`) as HTMLElement;
	const bodies = [...thread.querySelectorAll<HTMLElement>(".comment-thread-body")];
	for (const body of bodies) body.classList.remove("prose");
	const second = document.createElement("p");
	second.textContent = "a second paragraph";
	bodies.at(0)?.append(second);
	const probe = document.createElement("span");
	probe.style.fontSize = "var(--text-sm)";
	thread.append(probe);
	const wantSize = getComputedStyle(probe).fontSize;
	probe.remove();
	const shown = bodies.filter((body) => body.getClientRects().length > 0);
	return {
		bodies: shown.length,
		prose: thread.querySelectorAll(".prose").length,
		sizes: [...new Set(shown.map((body) => getComputedStyle(body).fontSize))],
		wantSize,
		spacing:
			Number.parseFloat(getComputedStyle(second).marginTop) / Number.parseFloat(getComputedStyle(second).fontSize),
		spilled: shown.filter((body) => body.scrollWidth > body.clientWidth).length,
		hidden: shown.filter((body) => body.getBoundingClientRect().height === 0).length,
		overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
};

type CtShrink = Record<"row" | "rowFixed" | "fit" | "centred" | "centredFixed" | "available", number>;

/** The docs page's width advice, tried on a real thread (runs in the page). */
const readCtShrink = (scope: string): CtShrink => {
	const thread = document.querySelector(`${scope} .comment-thread`) as HTMLElement;
	const wrap = document.createElement("div");
	thread.before(wrap);
	wrap.append(thread);
	const measure = (wrapper: string, own: string) => {
		wrap.style.cssText = wrapper;
		thread.style.cssText = own;
		return thread.getBoundingClientRect().width;
	};
	const column = "display:flex;flex-direction:column;align-items:center";
	return {
		available: wrap.getBoundingClientRect().width,
		row: measure("display:flex", ""),
		rowFixed: measure("display:flex", "flex:1;min-width:0"),
		fit: measure("", "width:fit-content"),
		centred: measure(column, ""),
		centredFixed: measure(column, "width:100%"),
	};
};

const countMenuRemovals = (selector: string) => {
	const menu = document.querySelector(selector);
	document.body.dataset.removals = "0";
	new MutationObserver((records) => {
		for (const node of records.flatMap((record) => [...record.removedNodes])) {
			if (node.contains(menu)) document.body.dataset.removals = String(Number(document.body.dataset.removals) + 1);
		}
	}).observe(document.body, { childList: true, subtree: true });
};

type ReorderMenu = { name: string; comment: string; viewport: Viewport; initScript?: () => void };

/** Reordering moves the comment under an open More menu. */
const menuFollowsReorder = ({ name, comment, viewport, initScript: init_script }: ReorderMenu): Check => ({
	name,
	initScript: init_script,
	route: CT_ROUTE,
	viewport,
	measure: async (page) => {
		const target = { trigger: `${ctArticle(CT_BLOG, comment)} .comment-thread-more`, menu: CT_MENU };
		await page.addStyleTag({ content: "* { overflow-anchor: none !important; }" });
		// The thread's start at the top: the moved row has to stay in view at either end of it.
		await page.locator(CT_BLOG).evaluate((el) => {
			window.scrollBy(0, el.getBoundingClientRect().top - 80);
		});
		await page.locator(target.trigger).click();
		await page.locator(CT_MENU).waitFor({ state: "visible" });
		await settle(page);
		await page.evaluate(tagFocused);
		const before = await page.evaluate(readBeside, target);
		await page.evaluate(countMenuRemovals, CT_MENU);
		// A native click(): a pointer press would dismiss the menu.
		await page
			.locator(CT_BLOG)
			.getByRole("button", { name: "newest first" })
			.evaluate((el: HTMLElement) => {
				el.click();
			});
		await settle(page);
		const movable = await page.evaluate(() => "moveBefore" in Element.prototype);
		const removals = await page.evaluate(() => Number(document.body.dataset.removals));
		return { before, after: await page.evaluate(readBeside, target), movable, removals };
	},
	failures: (seen) => [
		...expectEqual("[check] moveBefore is as set up", seen.movable, !init_script),
		// Without it, only a row the reorder actually re-inserts exercises the closed popover.
		...expectEqual("[check] the menu was taken off the page", Number(seen.removals) > 0, Boolean(init_script)),
		...besideFailures(seen.before as Beside, seen.after as Beside),
	],
});

const commentThreadChecks: Check[] = [
	{
		name: "comment-thread-guides",
		route: CT_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.locator(`${ctArticle(CT_BLOG, "tom")} .comment-thread-body`).hover();
			await settle(page);
			const wide = await page.evaluate(readCtGuides, CT_BLOG);
			const tint = await page.evaluate(readCtTint, { scope: CT_BLOG, id: "tom" });
			await capture("wide", CT_BLOG);
			await page.setViewportSize(MOBILE);
			await page.locator(`${ctArticle(CT_BLOG, "ana")} .comment-thread-continue`).click();
			await settle(page);
			const narrow = await page.evaluate(readCtGuides, CT_BLOG);
			await capture("wrapped", CT_BLOG);
			return { wide, narrow, tint };
		},
		failures: (seen) => {
			const wide = seen.wide as CtGuide[];
			const narrow = seen.narrow as CtGuide[];
			const deep = narrow.find((row) => row.id === "alexandra");
			return [
				...ctWant("demo", "blog comments on screen", wide.length, 7),
				...ctWant("demo", "five levels", Math.max(0, ...wide.map((row) => row.level)), 4),
				...ctWant("demo", "the long byline wraps at 390px", (deep?.bylineHeight ?? 0) > 34, true),
				...ctWant("check", "wrapped byline has an elbow to measure", typeof deep?.elbowGap, "number"),
				...ctGuideFailures("1280", wide, 9),
				...ctGuideFailures("390", narrow, 3),
				...ctTintFailures("hover tom", seen.tint as CtTint),
			];
		},
	},
	{
		name: "comment-thread-wide",
		route: CT_ROUTE,
		viewport: DESKTOP,
		measure: async (page) => ({ seen: await page.evaluate(readCtLayout, CT_BLOG) }),
		failures: (result) => {
			const seen = result.seen as CtLayout;
			return [
				...ctWant("demo", "the thread is wider than 420px", seen.threadWidth > 420, true),
				...ctWant("component", "Continue controls", seen.continues, 0),
				...ctWant("component", "section lines", seen.lines, []),
				...ctWant("component", "visible Replying to lines", Object.keys(seen.targets), []),
				...ctWant("component", "level 4 indent steps", seen.indentOfDeepest, 4),
			];
		},
	},
	{
		name: "comment-thread-compose",
		route: CT_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const box = ctBox(CT_BLOG, "tom");
			const added = `${CT_BLOG} .comment-thread > .comment-thread-editor`;
			const add = `${CT_BLOG} .comment-thread-add`;
			await page.locator(`${ctArticle(CT_BLOG, "tom")} .comment-thread-reply`).click();
			await settle(page);
			const opened = await ctState(page, CT_BLOG, box);
			await page.keyboard.type("   ");
			await settle(page);
			const blank = await ctState(page, CT_BLOG, box);
			await page.locator(`${box} textarea`).fill("Held for fifteen minutes.");
			await settle(page);
			await capture("open", CT_BLOG);
			await page.locator(`${box} .comment-thread-send`).click();
			const sending = await ctState(page, CT_BLOG, box);
			await capture("sending", box);
			await page.locator(box).waitFor({ state: "detached" });
			await settle(page);
			const sent = await ctState(page, CT_BLOG, box);
			const reply = await page.locator(`${ctArticle(CT_BLOG, "blog-1")} .comment-thread-body`).textContent();

			const place = await page.evaluate(
				(selector) => document.querySelector(selector)?.previousElementSibling?.className ?? null,
				add,
			);
			await page.locator(add).click();
			await settle(page);
			const fresh = await ctState(page, CT_BLOG, added);
			await page.locator(`${added} textarea`).fill("Thanks all.");
			await page.locator(`${added} .comment-thread-send`).click();
			await page.locator(added).waitFor({ state: "detached" });
			await settle(page);
			const posted = await ctState(page, CT_BLOG, added);
			const addFocused = await page.locator(add).evaluate((el) => el === document.activeElement);
			return { opened, blank, sending, sent, reply, place, fresh, posted, addFocused };
		},
		failures: (seen) => {
			const opened = seen.opened as CtState;
			const blank = seen.blank as CtState;
			const sending = seen.sending as CtState;
			const sent = seen.sent as CtState;
			const fresh = seen.fresh as CtState;
			const posted = seen.posted as CtState;
			return [
				...ctWant("component", "Reply focuses the box", [opened.focus, opened.focusInBox], ["textarea", true]),
				...ctWant("component", "caption", opened.caption, "Replying to Tom Ellis"),
				...ctWant("component", "guides continue past the box", opened.guides, ["tree-guide-line"]),
				...ctWant("component", "Send disabled with no text", opened.sendDisabled, true),
				...ctWant("component", "Send disabled for spaces", blank.sendDisabled, true),
				...ctWant("check", "read while still sending", sending.sending, "Sending…"),
				...ctWant("component", "sending: read only", sending.readOnly, true),
				...ctWant("component", "sending: Send disabled", sending.sendDisabled, true),
				...ctWant("component", "sending: button still named", sending.sendName, "Send reply"),
				...ctWant("component", "sending: Cancel hidden", sending.cancel, false),
				...ctWant("component", "sending: focus stays in the field", sending.focus, "textarea"),
				...ctWant("component", "success returns focus to Reply", sent.focus, "reply:tom"),
				...ctWant("component", "status", sent.status, "Reply sent."),
				...ctWant("demo", "the new reply is there", seen.reply, "Held for fifteen minutes."),
				...ctWant("component", "Add comment follows the last comment", seen.place, "comment-thread-list"),
				...ctWant("component", "Add comment focuses the box", fresh.focus, "textarea"),
				...ctWant("component", "new comment caption", fresh.caption, "New comment"),
				...ctWant("component", "new comment button", fresh.send, "Post comment"),
				...ctWant("component", "status after posting", posted.status, "Comment posted."),
				...ctWant("component", "posting returns focus to Add comment", seen.addFocused, true),
			];
		},
	},
	{
		name: "comment-thread-failed",
		route: CT_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const box = ctBox(CT_FAILING, "noor");
			await page.locator(CT_FAILING).getByRole("button", { name: "fail next send" }).click();
			await page.locator(`${ctArticle(CT_FAILING, "noor")} .comment-thread-reply`).click();
			await page.locator(`${box} textarea`).fill("Yes, one guest each.");
			await ctTag(page, box);
			await page.locator(`${box} .comment-thread-send`).click();
			await page.locator(`${box} .comment-thread-alert`).waitFor({ state: "visible" });
			await settle(page);
			const failed = await ctState(page, CT_FAILING, box);
			await capture("failed", CT_FAILING);
			await page.keyboard.press("Enter");
			await page.locator(box).waitFor({ state: "detached" });
			await settle(page);
			const retried = await ctState(page, CT_FAILING, box);
			const reply = await page.locator(`${ctArticle(CT_FAILING, "failing-1")} .comment-thread-body`).textContent();
			return { failed, retried, reply };
		},
		failures: (seen) => {
			const failed = seen.failed as CtState;
			const retried = seen.retried as CtState;
			return [
				...ctWant("component", "same textarea element", failed.sameField, true),
				...ctWant("component", "draft kept", failed.value, "Yes, one guest each."),
				...ctWant("component", "focus on Retry", failed.focus, "send:"),
				...ctWant("component", "button says Retry", failed.send, "Retry"),
				...ctWant("component", "message", failed.alert, "Not sent. Your draft is still here."),
				...ctWant("component", "message visible", failed.alertShown, true),
				...ctWant("component", "message describes the field", failed.described, failed.alert),
				...ctWant("component", "Cancel available", failed.cancel, true),
				...ctWant("component", "retry returns focus to Reply", retried.focus, "reply:noor"),
				...ctWant("component", "status", retried.status, "Reply sent."),
				...ctWant("demo", "the retried reply is there", seen.reply, "Yes, one guest each."),
			];
		},
	},
	{
		name: "comment-thread-delete",
		route: CT_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await ctOpenDelete(page, CT_BOOKING);
			const asked = await ctReadDelete(page, CT_BOOKING);
			await capture("dialog", CT_ALERT);
			await ctConfirmDelete(page, CT_BOOKING);
			const deleted = await ctReadDelete(page, CT_BOOKING);
			await capture("deleted", CT_BOOKING);
			return { asked, deleted };
		},
		failures: (seen) => {
			const asked = seen.asked as CtDelete;
			return [
				...ctWant("component", "dialog open", asked.dialog, true),
				...ctWant("component", "dialog starts on Cancel", asked.focusText, "Cancel"),
				...ctWant("component", "dialog description", asked.description, "Replies stay in place."),
				...ctDeletedFailures("deleted", seen.deleted as CtDelete),
			];
		},
	},
	{
		name: "comment-thread-continue-390",
		route: CT_ROUTE,
		viewport: MOBILE,
		touch: true,
		measure: async (page, capture) => {
			const toggle = page.locator(`${ctArticle(CT_BLOG, "ana")} .comment-thread-continue`);
			const back = page.locator(
				`${CT_BLOG} .comment-thread-section-open > .comment-thread-back-item .comment-thread-back`,
			);
			const read = () => page.evaluate(readCtLayout, CT_BLOG);
			await toggle.scrollIntoViewIfNeeded();
			await settle(page);
			const closed = await read();
			await capture("closed", CT_BLOG);
			await toggle.focus();
			await page.keyboard.press("Tab");
			const tabbed = await read();
			await toggle.tap();
			await settle(page);
			const open = await read();
			await capture("open", CT_BLOG);
			await back.tap();
			await settle(page);
			const fromEnd = await read();
			await toggle.tap();
			await settle(page);
			await toggle.tap();
			await settle(page);
			const fromTop = await read();
			return { closed, tabbed, open, fromEnd, fromTop };
		},
		failures: (seen) => {
			const closed = seen.closed as CtLayout;
			const tabbed = seen.tabbed as CtLayout;
			const open = seen.open as CtLayout;
			const fromEnd = seen.fromEnd as CtLayout;
			const fromTop = seen.fromTop as CtLayout;
			return [
				...ctWant("demo", "the thread is narrow", closed.threadWidth <= 420, true),
				...ctWant("component", "closed: control text", closed.continueText, "Continue thread · 2 replies"),
				...ctWant("component", "closed: aria-expanded", closed.expanded, "false"),
				...ctWant("component", "closed: section hidden", closed.sectionShown, false),
				...ctWant("component", "closed: section lines", closed.lines, []),
				...ctWant("component", "closed: Replying to lines", closed.targets, {}),
				...ctWant("component", "Tab skips the closed section", tabbed.focus, "reply:sam"),
				...ctWant("component", "open: aria-expanded", open.expanded, "true"),
				...ctWant("component", "open: control text", open.continueText, "Back to thread"),
				...ctWant("component", "open: section shown", open.sectionShown, true),
				...ctNear("component", "open: section starts at no indent", open.sectionInset, 0),
				...ctWant("component", "open: every reply in it, and Sam, says who it answers", open.targets, {
					"tom-2": "Replying to Ana Díaz",
					alexandra: "Replying to Tom Ellis",
					sam: "Replying to Maya Chen",
				}),
				...ctWant("component", "open: a 1px line above and below", open.lines, ["1px/1px"]),
				...ctWant("component", "open: deepest indent", open.indentOfDeepest, 1),
				...ctWant("component", "open: sideways page scroll", open.overflow, 0),
				...ctWant("component", "end Back closes", fromEnd.sectionShown, false),
				...ctWant("component", "end Back focuses the first button", fromEnd.focus, "continue:ana"),
				...ctWant("component", "first Back closes", fromTop.sectionShown, false),
				...ctWant("component", "first Back keeps focus", fromTop.focus, "continue:ana"),
			];
		},
	},
	{
		name: "comment-thread-header-390",
		route: CT_ROUTE,
		viewport: MOBILE,
		touch: true,
		measure: async (page, capture) => {
			// A native click() opens the section without leaving a sticky hover tint behind.
			await page.locator(`${ctArticle(CT_BLOG, "ana")} .comment-thread-continue`).evaluate((el: HTMLElement) => {
				el.click();
			});
			const article = page.locator(ctArticle(CT_BLOG, "alexandra"));
			await article.focus();
			await settle(page);
			const offsets = await article.evaluate((el: HTMLElement) => {
				const range = document.createRange();
				range.selectNodeContents(el.querySelector(".comment-thread-author") as HTMLElement);
				const lines = [...range.getClientRects()];
				const line = lines.at(0) as DOMRect;
				const centre = (selector: string) => {
					const box = (el.querySelector(selector) as HTMLElement).getBoundingClientRect();
					return box.top + box.height / 2 - (line.top + line.height / 2);
				};
				const body = el.querySelector(".comment-thread-body") as HTMLElement;
				return {
					reply: centre(".comment-thread-reply"),
					more: centre(".comment-thread-more"),
					nameLines: lines.length,
					spilled: body.scrollWidth - body.clientWidth,
				};
			});
			const tint = await page.evaluate(readCtTint, { scope: CT_BLOG, id: "alexandra" });
			await capture("long-name", ctArticle(CT_BLOG, "alexandra"));
			return { offsets, tint };
		},
		failures: (seen) => {
			const offsets = seen.offsets as { reply: number; more: number; nameLines: number; spilled: number };
			const tint = seen.tint as CtTint;
			return [
				...ctWant("demo", "the long name wraps", offsets.nameLines > 1, true),
				...ctNear("component", "Reply on the author's first line", offsets.reply, 0, 1.5),
				...ctNear("component", "More on the author's first line", offsets.more, 0, 1.5),
				...ctWant("component", "the name stays in its own column", tint.controlsGap >= 0, true),
				...ctWant("component", "the long event key wraps", offsets.spilled, 0),
				...ctTintFailures("focused alexandra", tint),
			];
		},
	},
	{
		name: "comment-thread-tap-390",
		route: CT_ROUTE,
		viewport: MOBILE,
		touch: true,
		compareFine: true,
		measure: async (page) => {
			await page.locator(ctArticle(CT_BOOKING, "lena")).scrollIntoViewIfNeeded();
			await settle(page);
			return { seen: await page.evaluate(readCtTap, { scope: CT_BOOKING, label: CT_WRAPPING_LINK }) };
		},
		failures: (result, fine_result) => {
			const seen = result.seen as CtTap;
			const fine = fine_result.seen as CtTap;
			return [
				...seen.rects.flatMap((rect, index) => {
					const other = fine.rects.at(index);
					return (["x", "y", "w", "h"] as const).flatMap((key) =>
						ctNear("component", `${rect.name} ${key} matches the fine pointer`, rect[key], other?.[key] ?? Number.NaN),
					);
				}),
				...ctWant("check", "Reply has a tap extension above it", seen.replyExtends, true),
				...ctWant("check", "the link runs under Reply and More", seen.linkUnderReply, true),
				...ctWant("check", "the link's last line runs above the foot button", seen.linkOverFoot, true),
				...ctWant("component", "a tap on the link under Reply hits the link", seen.linkHitUnderReply, true),
				...ctWant("component", "a tap on the link under More hits the link", seen.linkHitUnderMore, true),
				...ctWant("component", "a tap on the link above the foot hits the link", seen.linkHitOverFoot, true),
			];
		},
	},
	{
		name: "comment-thread-menu-390",
		route: CT_ROUTE,
		viewport: MOBILE,
		touch: true,
		measure: async (page, capture) => {
			await page.locator(`${ctArticle(CT_BLOG, "maya")} .comment-thread-more`).tap();
			await page.locator(CT_MENU).waitFor({ state: "visible" });
			await settle(page);
			const menu = await page.evaluate(readCtMenu, CT_MENU);
			await capture("menu", CT_MENU);
			return { menu };
		},
		failures: (seen) => {
			const menu = seen.menu as CtBox | null;
			if (menu === null) return ["[component] no menu opened"];
			return [
				...ctWant("component", "menu has a size", menu.width > 0 && menu.height > 0, true),
				...(["left", "top", "right", "bottom"] as const).flatMap((side) =>
					ctWant("component", `menu inside the viewport (${side})`, menu[side] >= 0, true),
				),
			];
		},
	},
	{
		name: "comment-thread-menu-reply",
		route: CT_ROUTE,
		viewport: DESKTOP,
		measure: async (page) => {
			const box = ctBox(CT_BLOG, "maya");
			const more = page.locator(`${ctArticle(CT_BLOG, "maya")} .comment-thread-more`);
			const cancel = page.locator(`${box} .comment-thread-cancel`);
			await more.click();
			await page.getByRole("menuitem", { name: "Quote in reply" }).click();
			await settle(page);
			const clicked = await ctState(page, CT_BLOG, box);
			await cancel.click();
			await settle(page);
			const cancelled = await ctState(page, CT_BLOG, box);
			await more.focus();
			await page.keyboard.press("Enter");
			await page.getByRole("menuitem", { name: "Quote in reply" }).waitFor({ state: "visible" });
			await settle(page);
			await page.keyboard.press("Enter");
			await settle(page);
			const keyed = await ctState(page, CT_BLOG, box);
			return { clicked, cancelled, keyed };
		},
		failures: (seen) => {
			const quote = "> Can the same person hold two seats?\n\n";
			const cancelled = seen.cancelled as CtState;
			return [
				...(["clicked", "keyed"] as const).flatMap((path) => {
					const state = seen[path] as CtState;
					return [
						...ctWant("component", `${path}: focus in the box`, [state.focus, state.focusInBox], ["textarea", true]),
						...ctWant("demo", `${path}: quoted text`, state.value, quote),
						...ctWant("component", `${path}: caret at the end`, state.caret, [quote.length, quote.length]),
					];
				}),
				...ctWant("component", "Cancel returns to More", cancelled.focus, "more:maya"),
			];
		},
	},
	{
		name: "comment-thread-reorder",
		route: CT_ROUTE,
		viewport: DESKTOP,
		measure: async (page) => {
			const box = ctBox(CT_BLOG, "jo");
			// A native click() leaves focus where it is, unlike a pointer press.
			const sort = () =>
				page
					.locator(CT_BLOG)
					.getByRole("button", { name: "newest first" })
					.evaluate((el: HTMLElement) => {
						el.click();
					});
			const firstId = () => page.locator(`${CT_BLOG} article[data-comment-id]`).first().getAttribute("data-comment-id");
			await page.locator(`${ctArticle(CT_BLOG, "jo")} .comment-thread-reply`).click();
			await page.locator(`${box} textarea`).fill("half a thought");
			await page.locator(`${box} textarea`).evaluate((field: HTMLTextAreaElement) => {
				field.setSelectionRange(2, 6);
			});
			await ctTag(page, box);
			await sort();
			await settle(page);
			const reversed = await ctState(page, CT_BLOG, box);
			const top = await firstId();
			await sort();
			await settle(page);
			const restored = await ctState(page, CT_BLOG, box);
			await page.locator(`${ctArticle(CT_BLOG, "maya")} .comment-thread-reply`).focus();
			await sort();
			await settle(page);
			const button = await ctState(page, CT_BLOG, box);
			return { reversed, top, restored, button };
		},
		failures: (seen) => [
			...ctWant("demo", "newest first moves Jo to the top", seen.top, "jo"),
			...(["reversed", "restored"] as const).flatMap((step) => {
				const state = seen[step] as CtState;
				return [
					...ctWant("component", `${step}: same field`, state.sameField, true),
					...ctWant("component", `${step}: field still focused`, state.focus, "textarea"),
					...ctWant("component", `${step}: text and selection`, [state.value, state.caret], ["half a thought", [2, 6]]),
				];
			}),
			...ctWant("component", "a focused button keeps focus", (seen.button as CtState).focus, "reply:maya"),
		],
	},
	menuFollowsReorder({ name: "comment-thread-menu-follows", comment: "maya", viewport: DESKTOP }),
	// Without moveBefore a re-inserted row closes its menu's popover. "newest first" re-inserts jo's
	// row, from the end of the thread to the start, so the viewport has to hold both.
	menuFollowsReorder({
		name: "comment-thread-menu-follows-no-move-before",
		comment: "jo",
		viewport: { width: 1280, height: 3000 },
		initScript: () => {
			Reflect.deleteProperty(Element.prototype, "moveBefore");
		},
	}),
	{
		name: "comment-thread-modal",
		route: CT_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.getByRole("button", { name: "open the conversation" }).click();
			await page.locator(CT_OUTER).waitFor({ state: "visible" });
			await settle(page);
			await page.locator(`${ctArticle(CT_OUTER, "lena")} .comment-thread-more`).click();
			await page.locator(CT_MENU).waitFor({ state: "visible" });
			await settle(page);
			const menu = await page.evaluate(readCtMenu, CT_MENU);
			await capture("menu", CT_OUTER);
			await page.keyboard.press("Escape");
			await settle(page);
			const escaped = await ctReadDelete(page, CT_OUTER);
			const draft = page.locator(`${ctBox(CT_OUTER, "theo")} textarea`);
			await page.locator(`${ctArticle(CT_OUTER, "theo")} .comment-thread-reply`).click();
			await draft.fill("half a thought");
			await ctOpenDelete(page, CT_OUTER);
			const asked = await ctReadDelete(page, CT_OUTER);
			await capture("dialog", CT_ALERT);
			await page.keyboard.press("Tab");
			await settle(page);
			const tabbed = await ctReadDelete(page, CT_OUTER);
			await page.keyboard.press("Escape");
			await settle(page);
			const dismissed = await ctReadDelete(page, CT_OUTER);
			const kept = dismissed.outer ? await draft.inputValue() : null;
			await ctOpenDelete(page, CT_OUTER);
			await ctConfirmDelete(page, CT_OUTER);
			const deleted = await ctReadDelete(page, CT_OUTER);
			return { menu, escaped, asked, tabbed, dismissed, kept, deleted };
		},
		failures: (seen) => {
			const escaped = seen.escaped as CtDelete;
			const asked = seen.asked as CtDelete;
			const deleted = seen.deleted as CtDelete;
			return [
				...ctWant("component", "the menu opens in the modal", seen.menu !== null, true),
				...ctWant("component", "Escape closes the menu", escaped.menu, false),
				...ctWant("component", "Escape keeps the modal", escaped.outer, true),
				...ctWant("component", "confirm dialog starts on Cancel", asked.focusText, "Cancel"),
				...ctWant("component", "confirm dialog is on top", asked.confirmOnTop, true),
				...ctWant("component", "Tab reaches Delete", (seen.tabbed as CtDelete).focusText, "Delete"),
				...ctWant("component", "Escape closes the confirmation", (seen.dismissed as CtDelete).dialog, false),
				...ctWant("component", "Escape on the confirmation keeps the modal", (seen.dismissed as CtDelete).outer, true),
				...ctWant("component", "the draft is intact", seen.kept, "half a thought"),
				...ctWant("component", "modal still open after deleting", deleted.outer, true),
				...ctDeletedFailures("in modal", deleted),
			];
		},
	},
	{
		name: "comment-thread-forced-dark",
		route: CT_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			// readCtPaint resolves each token through one reused probe span, so it must not transition.
			await ctNoTransitions(page);
			const body = page.locator(`${ctArticle(CT_BOOKING, "lena")} .comment-thread-time`);
			await body.hover();
			await settle(page);
			const before = await page.evaluate(readCtPaint, CT_BOOKING);
			await page.evaluate(() => {
				document.documentElement.dataset.theme = "dark";
			});
			await page.locator(`${ctArticle(CT_BOOKING, "lena")} .comment-thread-more`).click();
			await page.locator(CT_MENU).waitFor({ state: "visible" });
			await settle(page);
			const after = await page.evaluate(readCtPaint, CT_BOOKING);
			await capture("forced-dark", CT_BOOKING);
			return { before, after };
		},
		failures: (seen) => {
			const before = seen.before as CtPaint;
			const after = seen.after as CtPaint;
			return [
				...ctWant("component", "color-scheme", after.scheme, "dark"),
				...ctWant(
					"check",
					"forcing dark changes a light page's text",
					before.scheme === "dark" || before.text !== after.text,
					true,
				),
				...ctWant("component", "body text follows --fg-muted (prose)", after.text, after.wantText),
				...ctWant("component", "author follows --fg", after.author, after.wantAuthor),
				...ctWant("component", "tint follows --bg-alt", after.tint, after.wantTint),
				...ctWant("component", "delete item follows --error-fg", after.danger, after.wantDanger),
			];
		},
	},
	{
		name: "comment-thread-no-prose",
		route: CT_ROUTE,
		viewport: MOBILE,
		measure: async (page, capture) => {
			await ctNoTransitions(page);
			const seen = await page.evaluate(readCtPlain, CT_BLOG);
			await settle(page);
			await capture("plain", CT_BLOG);
			return { seen };
		},
		failures: (result) => {
			const seen = result.seen as CtPlain;
			return [
				...ctWant("check", "no .prose left", seen.prose, 0),
				...ctWant("demo", "bodies on screen", seen.bodies > 3, true),
				...ctWant("component", "body size without prose.css", seen.sizes, [seen.wantSize]),
				...ctNear("component", "space between paragraphs, in em", seen.spacing, 1, 0.05),
				...ctWant("component", "bodies spilling sideways", seen.spilled, 0),
				...ctWant("component", "bodies with no height", seen.hidden, 0),
				...ctWant("component", "sideways page scroll", seen.overflow, 0),
			];
		},
	},
	{
		name: "comment-thread-nojs",
		route: CT_ROUTE,
		viewport: MOBILE,
		javaScript: false,
		measure: async (page, capture) => {
			const blog = await page.evaluate(readCtLayout, CT_BLOG);
			const unshown = await page
				.locator(".comment-thread article")
				.evaluateAll((all) =>
					all.filter((el) => el.getClientRects().length === 0).map((el) => el.getAttribute("data-comment-id")),
				);
			await capture("blog", CT_BLOG);
			return { blog, unshown };
		},
		failures: (seen) => {
			const blog = seen.blog as CtLayout;
			return [
				...ctWant("demo", "the thread is narrow", blog.threadWidth <= 420, true),
				...ctWant("component", "comments not on screen, collapsed branches included", seen.unshown, []),
				...ctWant("component", "inert Continue controls", blog.continues, 0),
				...ctWant("component", "level 4 indent steps", blog.indentOfDeepest, 4),
				...ctWant("component", "section lines", blog.lines, []),
				...ctWant("component", "sideways page scroll", blog.overflow, 0),
			];
		},
	},
	{
		// The docs page says shrink-to-fit parents need a width: hold it to that.
		name: "comment-thread-shrink",
		route: CT_ROUTE,
		viewport: DESKTOP,
		measure: async (page) => {
			await ctNoTransitions(page);
			return { seen: await page.evaluate(readCtShrink, CT_BLOG) };
		},
		failures: (result) => {
			const seen = result.seen as CtShrink;
			return [
				...ctWant("check", "there is width to take", seen.available > 420, true),
				...ctWant("demo", "docs claim: collapses in a flex row", seen.row < 1, true),
				...ctWant("demo", "docs claim: collapses at width fit-content", seen.fit < 1, true),
				...ctWant("demo", "docs claim: collapses in a centred column", seen.centred < 1, true),
				...ctNear("component", "flex 1 and min-width 0 fill the row", seen.rowFixed, seen.available, 1),
				...ctNear("component", "width 100% fills the column", seen.centredFixed, seen.available, 1),
			];
		},
	},
];
CHECKS.push(...commentThreadChecks);

// --- CommentThread reading checks: permalinks and collapse="comment" (issue #50) ----

const CT_READING = "#comment-thread-reading";
const ctToggle = (id: string) => `${ctArticle(CT_READING, id)} > .comment-thread-meta .comment-thread-toggle`;
const ctPermalink = (id: string) => `${ctArticle(CT_READING, id)} > .comment-thread-meta .comment-thread-permalink`;
const ctContinue = (id: string) => `${ctArticle(CT_READING, id)} > .comment-thread-continue`;
const ctBody = (id: string) => `${ctArticle(CT_READING, id)} > .comment-thread-body`;

type CtByline = { id: string; spread: number; texts: number; chevron: number };

/** Each byline's text baselines, found with a zero-height probe after each run of text. */
const readCtBylines = (scope: string): CtByline[] =>
	[...document.querySelectorAll(`${scope} article[data-comment-id]`)]
		.filter((article) => article.getClientRects().length > 0)
		.map((article) => {
			const byline = article.querySelector(":scope > .comment-thread-meta > .comment-thread-byline") as HTMLElement;
			const targets = [
				...byline.querySelectorAll(
					".comment-thread-author, .badge, .comment-thread-time, .comment-thread-toggle .btn-label > span:not(.sr-only)",
				),
			];
			const baselines = targets.map((el) => {
				const text = document.createElement("span");
				const probe = document.createElement("span");
				probe.style.cssText = "display:inline-block;width:0;height:0";
				text.append(...el.childNodes, probe);
				el.append(text);
				const bottom = probe.getBoundingClientRect().bottom;
				probe.remove();
				el.append(...text.childNodes);
				text.remove();
				return bottom;
			});
			const range = document.createRange();
			range.selectNodeContents(byline.querySelector(".comment-thread-author") as HTMLElement);
			const line = range.getClientRects().item(0) as DOMRect;
			const chevron = (byline.querySelector(".comment-thread-toggle .chevron") as SVGElement).getBoundingClientRect();
			return {
				id: article.getAttribute("data-comment-id") ?? "",
				spread: Math.max(...baselines) - Math.min(...baselines),
				texts: baselines.length,
				chevron: chevron.top + chevron.height / 2 - (line.top + line.height / 2),
			};
		});

const ctBylineFailures = (label: string, rows: CtByline[]): string[] =>
	rows.flatMap((row) => [
		...ctNear("component", `${label} ${row.id}: byline baselines apart`, row.spread, 0, 1),
		...ctNear("component", `${label} ${row.id}: chevron off the line's middle`, row.chevron, 0, 3),
	]);

const ctShown = (page: Page, selector: string) =>
	page.locator(selector).evaluate((el) => el.getClientRects().length > 0);

type CtReadingTap = {
	rects: CtRect[];
	aboveLink: boolean;
	aboveToggle: boolean;
	linkEnd: boolean;
	toggleStart: boolean;
	toggleEnd: boolean;
	/** How far the tap area of a toggle at the byline's end passes the thread's edge, in px. */
	pastEdge: number;
	bodyUnderLink: boolean;
	bodyUnderToggle: boolean;
	replyKept: boolean;
	wrapped: boolean;
	linkUnderWrapped: boolean;
};

/** Tap areas of one byline, then with a Reply button beside it and with the toggle wrapped. */
const readCtReadingTap = (input: { scope: string; label: string }): CtReadingTap => {
	const article = document.querySelector(`${input.scope} article[data-comment-id="calm"]`) as HTMLElement;
	const find = (selector: string) => article.querySelector(selector) as HTMLElement;
	const source = document.createElement("a");
	source.href = "#source";
	source.textContent = input.label;
	find(".comment-thread-body").replaceChildren(source);
	article.scrollIntoView({ block: "center" });
	const link = find(".comment-thread-permalink");
	const toggle = find(".comment-thread-toggle");
	const hit = (el: Element, x: number, y: number) => {
		const top = document.elementFromPoint(x, y);
		return top !== null && article.contains(top) && el.contains(top);
	};
	const mid = (selector: string) => {
		const rect = find(selector).getBoundingClientRect();
		return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
	};
	const a = link.getBoundingClientRect();
	const b = toggle.getBoundingClientRect();
	const onLink = mid(".comment-thread-permalink");
	const onToggle = mid(".comment-thread-toggle");
	const line = source.getClientRects().item(0) as DOMRect;
	const frame = article.getBoundingClientRect();
	const first = {
		rects: [".comment-thread-permalink", ".comment-thread-toggle"].map((selector) => {
			const rect = find(selector).getBoundingClientRect();
			return { name: selector, x: rect.x - frame.x, y: rect.y - frame.y, w: rect.width, h: rect.height };
		}),
		aboveLink: hit(link, onLink.x, a.top - 5),
		aboveToggle: hit(toggle, onToggle.x, b.top - 5),
		linkEnd: hit(link, a.right - 1, onLink.y),
		toggleStart: hit(toggle, b.left + 1, onToggle.y),
		toggleEnd: hit(toggle, b.right + 7, onToggle.y),
		pastEdge: 0,
		bodyUnderLink: hit(source, onLink.x, line.top + 2),
		bodyUnderToggle: hit(source, onToggle.x, line.top + 2),
	};
	// A read-only thread has no Reply, so one is added where the component puts it.
	const controls = document.createElement("div");
	controls.className = "comment-thread-controls";
	const reply = document.createElement("button");
	reply.className = "btn btn-ghost btn-sm comment-thread-reply";
	reply.textContent = "Reply";
	controls.append(reply);
	const meta = find(".comment-thread-meta");
	meta.style.gridTemplateColumns = "max-content auto";
	meta.style.justifyContent = "start";
	meta.append(controls);
	const r = reply.getBoundingClientRect();
	const replyKept = hit(reply, r.left + 1, r.top + r.height / 2);
	controls.remove();
	meta.style.cssText = "";
	// Narrow the byline until the toggle drops under the permalink.
	const byline = find(".comment-thread-byline");
	byline.style.width = `${String(link.getBoundingClientRect().right - byline.getBoundingClientRect().left + 2)}px`;
	const c = link.getBoundingClientRect();
	const wrapped = toggle.getBoundingClientRect().top >= c.bottom;
	const linkUnderWrapped = hit(link, c.left + c.width / 2, c.bottom - 2);
	byline.style.cssText = "justify-content:flex-end";
	const thread = article.closest(".comment-thread") as HTMLElement;
	const end = toggle.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(toggle, "::after").right);
	const pastEdge = Math.max(0, end - thread.getBoundingClientRect().right);
	return { ...first, pastEdge, replyKept, wrapped, linkUnderWrapped };
};

const commentReadingChecks: Check[] = [
	{
		name: "comment-thread-reading-byline",
		route: CT_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await ctNoTransitions(page);
			const open = await page.evaluate(readCtBylines, CT_READING);
			const openGuides = await page.evaluate(readCtGuides, CT_READING);
			await capture("open", CT_READING);
			// story and prune are last children.
			for (const id of ["prune", "story", "calm"]) await page.locator(ctToggle(id)).click();
			await page.mouse.move(0, 0);
			await settle(page);
			const closed = await page.evaluate(readCtBylines, CT_READING);
			const closedGuides = await page.evaluate(readCtGuides, CT_READING);
			const bodies = await Promise.all(["prune", "story", "calm"].map((id) => ctShown(page, ctBody(id))));
			await capture("closed", CT_READING);
			// A real browser blurs what it hides, so the focus rescue is proved here.
			await page.locator(ctToggle("calm")).click();
			await page.locator(ctBody("calm")).evaluate((body) => {
				const source = document.createElement("a");
				source.href = "#source";
				source.textContent = "source";
				body.append(source);
				source.focus();
			});
			await page.locator(ctToggle("calm")).evaluate((el: HTMLElement) => {
				el.click();
			});
			await settle(page);
			const rescued = await page.locator(ctToggle("calm")).evaluate((el) => el === document.activeElement);
			return { open, openGuides, closed, closedGuides, bodies, rescued };
		},
		failures: (seen) => {
			const open = seen.open as CtByline[];
			const closed = seen.closed as CtByline[];
			return [
				...ctWant("demo", "comments on screen", open.length, 8),
				...ctWant(
					"check",
					"a byline with a badge and a count was measured",
					open.some((row) => row.texts === 4),
					true,
				),
				...ctBylineFailures("open", open),
				...ctBylineFailures("closed", closed),
				...ctGuideFailures("open", seen.openGuides as CtGuide[], 9),
				...ctGuideFailures("closed", seen.closedGuides as CtGuide[], 9),
				...ctWant("component", "closed bodies on screen", seen.bodies, [false, false, false]),
				...ctWant("component", "focus in a closing body moves to the toggle", seen.rescued, true),
			];
		},
	},
	{
		name: "comment-thread-reading-permalink",
		route: CT_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await ctNoTransitions(page);
			const link = page.locator(ctPermalink("restore"));
			const style = () =>
				link.evaluate((el) => ({
					underline: getComputedStyle(el).textDecorationLine,
					ring: getComputedStyle(el).boxShadow,
					focused: el === document.activeElement,
				}));
			await link.scrollIntoViewIfNeeded();
			const rest = await style();
			await link.hover();
			const hovered = await style();
			await page.mouse.move(0, 0);
			await page.locator(ctToggle("restore")).focus();
			await page.keyboard.press("Shift+Tab");
			await settle(page);
			const focused = await style();
			const named = await page
				.locator(CT_READING)
				.getByRole("link", { name: "5h ago, comment by Marta Kelly", exact: true })
				.count();
			await capture("focus", ctArticle(CT_READING, "restore"));
			return { rest, hovered, focused, named };
		},
		failures: (seen) => {
			const rest = seen.rest as { underline: string; ring: string };
			const hovered = seen.hovered as { underline: string };
			const focused = seen.focused as { ring: string; focused: boolean };
			return [
				...ctWant("component", "no underline at rest", rest.underline, "none"),
				...ctWant("component", "underline on hover", hovered.underline, "underline"),
				...ctWant("component", "Shift+Tab from the toggle reaches the link", focused.focused, true),
				...ctWant("component", "focus ring", focused.ring !== "none" && focused.ring !== rest.ring, true),
				...ctWant("component", "link found by its name", seen.named, 1),
			];
		},
	},
	{
		name: "comment-thread-reading-continue",
		route: CT_ROUTE,
		viewport: MOBILE,
		touch: true,
		measure: async (page, capture) => {
			const more = page.locator(ctContinue("yesterday"));
			const child = page.locator(ctToggle("shrink"));
			const expanded = () => child.getAttribute("aria-expanded");
			await more.tap();
			await child.tap();
			await settle(page);
			const closed = [await expanded(), await ctShown(page, ctBody("shrink"))];
			await more.tap();
			await more.tap();
			await settle(page);
			const continued = [await expanded(), await ctShown(page, ctBody("shrink"))];
			await capture("continued", CT_READING);
			await page.locator(ctToggle("yesterday")).tap();
			await settle(page);
			const parent = await ctShown(page, ctContinue("yesterday"));
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
			);
			return { closed, continued, parent, overflow };
		},
		failures: (seen) => [
			...ctWant("component", "the reply closes inside the section", seen.closed, ["false", false]),
			...ctWant("component", "continuing into it reopens it", seen.continued, ["true", true]),
			...ctWant("component", "a closed comment hides Continue thread", seen.parent, false),
			...ctWant("component", "sideways page scroll", seen.overflow, 0),
		],
	},
	{
		name: "comment-thread-reading-tap",
		route: CT_ROUTE,
		viewport: MOBILE,
		touch: true,
		compareFine: true,
		measure: async (page) => {
			await ctNoTransitions(page);
			return { seen: await page.evaluate(readCtReadingTap, { scope: CT_READING, label: CT_WRAPPING_LINK }) };
		},
		failures: (result, fine_result) => {
			const seen = result.seen as CtReadingTap;
			const fine = fine_result.seen as CtReadingTap;
			return [
				...seen.rects.flatMap((rect, index) => {
					const other = fine.rects.at(index);
					return (["x", "y", "w", "h"] as const).flatMap((key) =>
						ctNear("component", `${rect.name} ${key} matches the fine pointer`, rect[key], other?.[key] ?? Number.NaN),
					);
				}),
				...ctWant("component", "tap area above the permalink", seen.aboveLink, true),
				...ctWant("component", "tap area above the toggle", seen.aboveToggle, true),
				...ctWant("component", "the permalink's end is its own", seen.linkEnd, true),
				...ctWant("component", "the toggle's start is its own", seen.toggleStart, true),
				...ctWant("component", "a narrow toggle grows toward the end", seen.toggleEnd, true),
				...ctNear("component", "tap area past the thread's edge", seen.pastEdge, 0, 0.5),
				...ctWant("component", "body link under the permalink", seen.bodyUnderLink, true),
				...ctWant("component", "body link under the toggle", seen.bodyUnderToggle, true),
				...ctWant("component", "Reply beside the toggle is not covered", seen.replyKept, true),
				...ctWant("check", "the toggle wrapped under the permalink", seen.wrapped, true),
				...ctWant("component", "a wrapped toggle leaves the permalink uncovered", seen.linkUnderWrapped, true),
			];
		},
	},
	{
		name: "comment-thread-reading-nojs",
		route: CT_ROUTE,
		viewport: MOBILE,
		javaScript: false,
		measure: async (page, capture) => {
			const hidden = (selector: string) =>
				page
					.locator(`${CT_READING} ${selector}`)
					.evaluateAll((all) => [all.length, all.filter((el) => el.getClientRects().length === 0).length]);
			const bodies = await hidden(".comment-thread-body");
			const toggles = await hidden(".comment-thread-toggle");
			await capture("plain", CT_READING);
			return { bodies, toggles };
		},
		failures: (seen) => [
			...ctWant("component", "bodies, and how many are hidden", seen.bodies, [10, 0]),
			...ctWant("component", "dead toggles, and how many are hidden", seen.toggles, [10, 10]),
		],
	},
];
CHECKS.push(...commentReadingChecks);

// --- CommandPalette descriptions (#51): one self-contained block ---
// Failure prefixes: [component] the library is wrong, [demo] the docs demo isn't set up as the
// check needs, [check] the probe itself can't prove anything.

const CPD_ROUTE = `${BASE}/components/command-palette/`;

type CpdRow = {
	name: string;
	described: boolean;
	shortcut: boolean;
	left: number;
	height: number;
	/** Shortcut centre minus row centre, or null without a shortcut. */
	offCentre: number | null;
	/** Both text lines sit inside the row's own box. */
	covered: boolean;
	named: boolean;
	colour: string | null;
};

const readCpdRows = (): CpdRow[] =>
	[...document.querySelectorAll<HTMLElement>('[role="listbox"] [role="option"]')].map((row) => {
		const box = row.getBoundingClientRect();
		const label = row.querySelector<HTMLElement>(".command-palette-label");
		const description = row.querySelector<HTMLElement>(".command-palette-description");
		const hintElement = row.querySelector<HTMLElement>(".command-palette-hint");
		const hint = hintElement?.getBoundingClientRect();
		const text = label ?? [...row.childNodes].find((node) => node instanceof Text && node.data.trim() !== "") ?? row;
		const range = document.createRange();
		range.selectNodeContents(text);
		return {
			name: text.textContent ?? "",
			described: description !== null,
			shortcut: hint !== undefined,
			left: range.getBoundingClientRect().left,
			height: box.height,
			offCentre: hint === undefined ? null : hint.top + hint.height / 2 - (box.top + box.height / 2),
			covered: [label, description].every((line) => {
				if (line === null) return true;
				const rect = line.getBoundingClientRect();
				return rect.top >= box.top && rect.bottom <= box.bottom;
			}),
			named:
				label === null ||
				(row.getAttribute("aria-labelledby") === label.id &&
					row.getAttribute("aria-describedby") ===
						[description?.id, hintElement?.id].filter((id) => id !== undefined).join(" ")),
			colour: description === null ? null : getComputedStyle(description).color,
		};
	});

type CpdHighlight = {
	selected: string | null;
	background: string;
	outline: string;
	lines: number;
	covered: boolean;
	colour: string | null;
	disabledOpacity: number | null;
};

const readCpdHighlight = (): CpdHighlight | null => {
	const row = [...document.querySelectorAll<HTMLElement>('[role="listbox"] [aria-describedby]')].at(1);
	if (row === undefined) return null;
	const box = row.getBoundingClientRect();
	const style = getComputedStyle(row);
	const lines = [...row.querySelectorAll<HTMLElement>(".command-palette-text > span")];
	const description = lines.at(1);
	const disabled = document.querySelector<HTMLElement>('[role="listbox"] [aria-disabled="true"][aria-describedby]');
	return {
		selected: row.getAttribute("aria-selected"),
		background: style.backgroundColor,
		outline: style.outlineStyle,
		lines: lines.length,
		covered: lines.every((line) => {
			const rect = line.getBoundingClientRect();
			return rect.top >= box.top && rect.bottom <= box.bottom;
		}),
		colour: description === undefined ? null : getComputedStyle(description).color,
		disabledOpacity: disabled === null ? null : Number(getComputedStyle(disabled).opacity),
	};
};

type CpdLine = { overflow: string; space: string; clipped: boolean; inside: boolean };

type CpdStress = {
	lines: CpdLine[];
	heights: { before: number[]; after: number[] };
	hint: { before: number; after: number; inside: boolean };
	sideways: { list: number; page: number };
};

const stressCpdRows = (): CpdStress | null => {
	const list = document.querySelector<HTMLElement>('[role="listbox"]');
	const rows = [...document.querySelectorAll<HTMLElement>('[role="listbox"] [aria-describedby]')];
	const row = rows.find((el) => el.querySelector(".command-palette-hint") !== null);
	const bare = rows.find((el) => el.querySelector(".command-palette-hint") === null);
	const hint = row?.querySelector<HTMLElement>(".command-palette-hint");
	if (!list || !row || !bare || !hint) return null;
	const stressed = [row, bare];
	const heights = () => stressed.map((el) => el.getBoundingClientRect().height);
	const before = { heights: heights(), hint: hint.getBoundingClientRect().width };
	const lines = stressed.flatMap((el) => [...el.querySelectorAll<HTMLElement>(".command-palette-text > span")]);
	for (const line of lines) {
		line.textContent = `${"An unreasonably long headline that keeps on going ".repeat(4)}${"x".repeat(80)}`;
	}
	const hintBox = hint.getBoundingClientRect();
	return {
		lines: lines.map((line) => ({
			overflow: getComputedStyle(line).textOverflow,
			space: getComputedStyle(line).whiteSpace,
			clipped: line.scrollWidth > line.clientWidth,
			inside:
				line.getBoundingClientRect().right <= (line.closest('[role="option"]')?.getBoundingClientRect().right ?? 0),
		})),
		heights: { before: before.heights, after: heights() },
		hint: {
			before: before.hint,
			after: hintBox.width,
			inside: hintBox.right <= row.getBoundingClientRect().right,
		},
		sideways: {
			list: list.scrollWidth - list.clientWidth,
			page: document.documentElement.scrollWidth - window.innerWidth,
		},
	};
};

/** The distinct heights of the rows without a description, with or without a shortcut. */
const cpdPlainHeights = (rows: CpdRow[], shortcut: boolean): number[] => [
	...new Set(rows.filter((row) => !row.described && row.shortcut === shortcut).map((row) => row.height)),
];

const openCpd = async (page: Page, demo: string, button: string) => {
	await page.addStyleTag({ content: "* { transition: none !important; }" });
	await page.locator(demo).getByRole("button", { name: button }).click();
	await page.getByRole("listbox").waitFor({ state: "visible" });
	await settle(page);
};

const openCpdSources = (page: Page) => openCpd(page, "#command-palette-sources-demo", "open article search");

const paletteDescriptionChecks: Check[] = [
	{
		name: "palette-description-rows",
		route: CPD_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const faint = await probeColor(page, "var(--fg-faint)");
			await openCpdSources(page);
			const rows = await page.evaluate(readCpdRows);
			await capture("list", "dialog.command-palette");
			await page.keyboard.press("Escape");
			await page.getByRole("listbox").waitFor({ state: "hidden" });
			await openCpd(page, "#command-palette-demo", "open command palette");
			return { faint, rows, basic: await page.evaluate(readCpdRows) };
		},
		failures: (seen) => {
			const rows = seen.rows as CpdRow[];
			const basic = seen.basic as CpdRow[];
			const described = rows.filter((row) => row.described);
			const plain = rows.filter((row) => !row.described);
			const centred = described.filter((row) => row.shortcut);
			const lefts = rows.map((row) => row.left);
			return [
				...(described.length > 0 && plain.length > 0 && centred.length > 0
					? []
					: ["[demo] needs described rows, plain rows and a described row with a shortcut"]),
				...(Math.max(...lefts) - Math.min(...lefts) <= 0.5
					? []
					: [`[component] labels do not share a left edge: ${lefts.join(", ")}`]),
				...centred
					.filter((row) => Math.abs(row.offCentre ?? Number.NaN) > 1)
					.map((row) => `[component] shortcut of "${row.name}" is ${String(row.offCentre)}px off centre`),
				...[true, false].flatMap((shortcut) => {
					const here = cpdPlainHeights(rows, shortcut);
					const there = cpdPlainHeights(basic, shortcut);
					const label = shortcut ? "with a shortcut" : "without a shortcut";
					if (here.length === 0 || there.length === 0) return [`[demo] no plain row ${label} in both demos`];
					return expectEqual(`[component] plain row height ${label}`, here, there);
				}),
				...described
					.filter((row) => row.height <= Math.max(...plain.map((other) => other.height)))
					.map((row) => `[component] "${row.name}" is no taller than a plain row`),
				...described.filter((row) => !row.covered).map((row) => `[component] "${row.name}" spills out of its row`),
				...described
					.filter((row) => !row.named)
					.map((row) => `[component] "${row.name}" is not labelled and described by its lines`),
				...expectEqual(
					"[component] description colour is --fg-faint",
					[...new Set(described.map((row) => row.colour))],
					[seen.faint],
				),
			];
		},
	},
	{
		name: "palette-description-highlight",
		route: CPD_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			const [bgAlt, faint] = await Promise.all([
				probeColor(page, "var(--bg-alt)"),
				probeColor(page, "var(--fg-faint)"),
			]);
			await openCpdSources(page);
			await page.locator('[role="listbox"] [aria-describedby]').nth(1).locator(".command-palette-description").hover();
			await settle(page);
			const row = await page.evaluate(readCpdHighlight);
			await capture("highlight", "dialog.command-palette");
			return { bgAlt, faint, row };
		},
		failures: (seen) => {
			const row = seen.row as CpdHighlight | null;
			if (row === null) return ["[demo] no second described row"];
			return [
				...expectEqual("[component] hovering the description selects the row", row.selected, "true"),
				...expectEqual("[component] highlighted background is --bg-alt", row.background, seen.bgAlt),
				...expectEqual("[component] highlight outline", row.outline, "solid"),
				...expectEqual("[component] lines in the row", row.lines, 2),
				...expectEqual("[component] highlight covers both lines", row.covered, true),
				...expectEqual("[component] description stays --fg-faint when highlighted", row.colour, seen.faint),
				...(row.disabledOpacity === null
					? ["[demo] no disabled described row"]
					: row.disabledOpacity < 1
						? []
						: ["[component] the disabled described row is not dimmed"]),
			];
		},
	},
	{
		name: "palette-description-390",
		route: CPD_ROUTE,
		viewport: MOBILE,
		measure: async (page, capture) => {
			await openCpdSources(page);
			const stress = await page.evaluate(stressCpdRows);
			await capture("long", "dialog.command-palette");
			return { stress };
		},
		failures: (seen) => {
			const stress = seen.stress as CpdStress | null;
			if (stress === null) return ["[demo] needs described rows both with and without a shortcut"];
			return [
				...expectEqual("[check] lines stressed", stress.lines.length, 4),
				...stress.lines.flatMap((line, at) => [
					...expectEqual(`[component] line ${String(at)} text-overflow`, line.overflow, "ellipsis"),
					...expectEqual(`[component] line ${String(at)} white-space`, line.space, "nowrap"),
					...expectEqual(`[component] line ${String(at)} is cut off`, line.clipped, true),
					...expectEqual(`[component] line ${String(at)} stays in its row`, line.inside, true),
				]),
				...expectEqual("[component] row heights with long text", stress.heights.after, stress.heights.before),
				...expectEqual("[component] shortcut width with long text", stress.hint.after, stress.hint.before),
				...expectEqual("[component] shortcut stays in its row", stress.hint.inside, true),
				...expectEqual("[component] sideways list scroll", stress.sideways.list, 0),
				...(stress.sideways.page <= 0
					? []
					: [`[component] the page scrolls sideways by ${String(stress.sideways.page)}px at 390`]),
			];
		},
	},
];
CHECKS.push(...paletteDescriptionChecks);

// --- CommandPalette query action: one self-contained block ---

type CpqSearch = { dialogs: string[]; focused: string | null; value: string | null };

const readCpqSearch = (): CpqSearch => {
	const active = document.activeElement;
	return {
		dialogs: [...document.querySelectorAll("dialog[open]")].map((el) => el.getAttribute("aria-label") ?? ""),
		focused: active?.getAttribute("aria-label") ?? active?.textContent.trim() ?? null,
		value: active instanceof HTMLInputElement ? active.value : null,
	};
};

const readCpqSideways = () => {
	const list = document.querySelector<HTMLElement>('[role="listbox"]');
	return list ? list.scrollWidth - list.clientWidth : -1;
};

const CPQ_QUERY = 'zed "<q>"';

const chooseCpq = async (page: Page, how: "Enter" | "click") => {
	await openCpd(page, "#command-palette-query-demo", "open page jump");
	await page.keyboard.type(CPQ_QUERY);
	await settle(page);
	if (how === "Enter") await page.keyboard.press("Enter");
	else await page.locator('[role="listbox"] [role="option"]').last().click();
	await settle(page);
	const search = await page.evaluate(readCpqSearch);
	await page.keyboard.press("Escape");
	await settle(page);
	return { search, after: await page.evaluate(readCpqSearch) };
};

const paletteQueryChecks: Check[] = [
	{
		// Closing moves focus back to the opener during keydown: only a real browser then presses it.
		name: "palette-enter-no-reopen",
		route: CPD_ROUTE,
		viewport: DESKTOP,
		measure: async (page) => {
			await openCpd(page, "#command-palette-demo", "open command palette");
			await page.keyboard.press("Enter");
			await settle(page);
			return { open: await page.locator("dialog[open]").count() };
		},
		failures: (seen) => expectEqual("[component] dialogs open after Enter on a command", seen.open, 0),
	},
	{
		name: "palette-query-action",
		route: CPD_ROUTE,
		viewport: DESKTOP,
		measure: async (page) => ({ enter: await chooseCpq(page, "Enter"), click: await chooseCpq(page, "click") }),
		failures: (seen) =>
			(["enter", "click"] as const).flatMap((how) => {
				const { search, after } = seen[how] as { search: CpqSearch; after: CpqSearch };
				return [
					...expectEqual(`[component] ${how}: only the second dialog is open`, search.dialogs, ["Search"]),
					...expectEqual(`[component] ${how}: it keeps focus`, search.focused, "Search the docs"),
					...expectEqual(`[component] ${how}: it has the typed text`, search.value, CPQ_QUERY),
					...expectEqual(`[component] ${how}: Escape closes everything`, after.dialogs, []),
					...expectEqual(`[component] ${how}: focus returns to the opener`, after.focused, "open page jump"),
				];
			}),
	},
	{
		name: "palette-query-long",
		route: CPD_ROUTE,
		viewport: MOBILE,
		measure: async (page, capture) => {
			await openCpd(page, "#command-palette-query-demo", "open page jump");
			await page.keyboard.insertText("x".repeat(400));
			await settle(page);
			await capture("long", "dialog.command-palette");
			return { sideways: await page.evaluate(readCpqSideways) };
		},
		failures: (seen) => expectEqual("[component] sideways list scroll with a long query", seen.sideways, 0),
	},
];
CHECKS.push(...paletteQueryChecks);

// --- CommandPalette keyboard scrolling: one self-contained block ---

type CpkStep = {
	key: string;
	id: string | null;
	/** How far the highlighted row sticks out of the list's box, in px. */
	outside: number;
	/** How far the row's group header sits above the list's box, or null without one. */
	header: number | null;
	first: boolean;
	listTop: number;
	pageTop: number;
};

const readCpkStep = (key: string): CpkStep => {
	const list = document.querySelector<HTMLElement>('[role="listbox"]');
	const row = list?.querySelector<HTMLElement>('[aria-selected="true"]');
	const pageTop = window.scrollY;
	if (!list || !row) return { key, id: null, outside: 0, header: null, first: false, listTop: 0, pageTop };
	const box = list.getBoundingClientRect();
	const rect = row.getBoundingClientRect();
	const header = row.closest('[role="group"]')?.querySelector(".command-palette-group-label");
	return {
		key,
		id: row.id,
		outside: Math.max(0, box.top - rect.top, rect.bottom - box.bottom),
		header: header ? Math.max(0, box.top - header.getBoundingClientRect().top) : null,
		first: list.querySelector('[role="option"]:not([aria-disabled="true"])') === row,
		listTop: list.scrollTop,
		pageTop,
	};
};

const readCpkList = () => {
	const list = document.querySelector<HTMLElement>('[role="listbox"]');
	return { scrollTop: list?.scrollTop ?? -1, overflow: list ? list.scrollHeight - list.clientHeight : 0 };
};

/** The ranked demo has five rows under three headers: enough to overflow a capped list. */
const CPK_ROWS = 5;
const CPK_KEYS = [
	...Array.from({ length: CPK_ROWS + 1 }, () => "ArrowDown"),
	...Array.from({ length: CPK_ROWS + 1 }, () => "ArrowUp"),
];

const paletteKeyboardChecks: Check[] = [
	{
		name: "palette-keyboard-scroll",
		route: CPD_ROUTE,
		viewport: DESKTOP,
		measure: async (page, capture) => {
			await page.addStyleTag({ content: ".command-palette-list { max-height: 6rem !important; }" });
			await openCpd(page, "#command-palette-ranked-demo", "open ranked palette");
			// The pointer rests over the list, so rows scroll under it: that must not steal the highlight.
			await page.locator('[role="listbox"] [role="option"]').first().hover();
			const start = await page.evaluate(readCpkStep, "open");
			const steps: CpkStep[] = [];
			for (const key of CPK_KEYS) {
				await page.keyboard.press(key);
				await settle(page);
				steps.push(await page.evaluate(readCpkStep, key));
			}
			await page.keyboard.press("ArrowUp");
			await settle(page);
			const scrolled = await page.evaluate(readCpkList);
			await capture("last-row", "dialog.command-palette");
			await page.keyboard.type("o");
			await settle(page);
			return { start, steps, scrolled, queried: await page.evaluate(readCpkList) };
		},
		failures: (seen) => {
			const start = seen.start as CpkStep;
			const steps = seen.steps as CpkStep[];
			const scrolled = seen.scrolled as { scrollTop: number; overflow: number };
			const queried = seen.queried as { scrollTop: number; overflow: number };
			const ids = steps.map((step) => step.id);
			const down = ids.slice(0, CPK_ROWS);
			// From the first row, ArrowUp wraps to the last and then walks back.
			const expected = [start.id, ...down.slice(0, -1).toReversed()];
			return [
				...(scrolled.overflow > 0 ? [] : ["[check] the capped list does not overflow"]),
				...(new Set(down).size === CPK_ROWS ? [] : ["[component] ArrowDown did not visit every row"]),
				...expectEqual("[component] ArrowDown wraps to the first row", ids.at(CPK_ROWS - 1), start.id),
				...expectEqual(
					"[component] ArrowUp retraces the rows",
					ids.slice(CPK_ROWS + 1, CPK_ROWS + 1 + expected.length),
					expected,
				),
				...steps.flatMap((step, at) => {
					const label = `step ${String(at)} (${step.key})`;
					return [
						...(step.outside <= 1
							? []
							: [`[component] ${label}: the row is ${String(step.outside)}px outside the list`]),
						...(!step.first || (step.header !== null && step.header <= 1)
							? []
							: [`[component] ${label}: the first row's group header is hidden`]),
						...expectEqual(`[component] ${label}: page scroll`, step.pageTop, start.pageTop),
					];
				}),
				...(steps.some((step) => step.listTop > 0) && scrolled.scrollTop > 0
					? []
					: ["[component] the list never scrolled"]),
				...expectEqual("[component] a changed query starts at the top", queried.scrollTop, 0),
			];
		},
	},
];
CHECKS.push(...paletteKeyboardChecks);

// --- A hidden anchored panel keeps focus: one self-contained block ---

const readOffscreen = () => {
	const panel = document.querySelector<HTMLElement>(":popover-open");
	const style = panel ? getComputedStyle(panel) : undefined;
	return {
		open: panel !== null,
		anchorHidden: panel?.dataset.anchorHidden === "",
		opacity: style?.opacity ?? null,
		pointer: style?.pointerEvents ?? null,
		focusInside: panel?.contains(document.activeElement) ?? false,
	};
};

CHECKS.push({
	name: "anchor-hidden-focus",
	route: `${BASE}/components/dropdown/`,
	viewport: DESKTOP,
	measure: async (page) => {
		const trigger = page.locator("main [aria-haspopup='menu']").first();
		await trigger.focus();
		await page.keyboard.press("Enter");
		await settle(page);
		await page.evaluate(() => {
			window.scrollBy(0, window.innerHeight * 2);
		});
		await settle(page);
		const offscreen = await page.evaluate(readOffscreen);
		await page.keyboard.press("Escape");
		await settle(page);
		return {
			offscreen,
			closed: !(await page.evaluate(readOffscreen)).open,
			returned: await trigger.evaluate((el) => el === document.activeElement),
		};
	},
	failures: (seen) => [
		...expectEqual("[component] the off-screen menu", seen.offscreen, {
			open: true,
			anchorHidden: true,
			opacity: "0",
			pointer: "none",
			focusInside: true,
		}),
		...expectEqual("[component] Escape closes it", seen.closed, true),
		...expectEqual("[component] focus returns to the trigger", seen.returned, true),
	],
});

const wanted = (slug: string) => !only || only.includes(slug);
// --only doubles as a check filter: a name in the list runs that check alone (page slugs are
// unaffected), so a single failing check can be rerun without a full docs build sweep.
const checkList = only ? CHECKS.filter((check) => only.includes(check.name)) : CHECKS;

/** prepare + measure + failure messages for one check/theme; a crash (usually a Playwright timeout) rejects. */
const prepareAndMeasure = async (
	browser: Browser,
	check: Check,
	theme: Theme,
	page: Page,
	prefix: string,
	capture: Capture,
): Promise<string[]> => {
	if (check.prepare) await check.prepare(page);
	const seen = await check.measure(page, capture);
	log(`check ${prefix}: ${JSON.stringify(seen)}`);
	return check.compareFine ? check.failures(seen, await measureFine(browser, check, theme)) : check.failures(seen);
};

const crashText = (crash: unknown): string =>
	crash instanceof Error ? crash.message : typeof crash === "string" ? crash : JSON.stringify(crash);

const main = async () => {
	if (duplicate) {
		log(`two pages share the slug "${duplicate.slug}"`);
		return 1;
	}
	mkdirSync(outDir, { recursive: true });
	for (const file of readdirSync(outDir).filter((name) => name.endsWith(".png"))) rmSync(join(outDir, file));

	const browser = await chromium.launch();
	const shots: string[] = [];
	const shoot = async (page: Page, name: string, full_page: boolean) => {
		await page.screenshot({ path: join(outDir, name), fullPage: full_page, animations: "disabled" });
		shots.push(name);
	};

	for (const { route, slug } of routes.filter((r) => wanted(r.slug))) {
		for (const theme of THEMES) {
			const page = await openPage(browser, theme, DESKTOP, route);
			await shoot(page, `${slug}__${theme}.png`, true);
			await page.context().close();

			if (MOBILE_PAGES.has(slug)) {
				const mobile = await openPage(browser, theme, MOBILE, route);
				await shoot(mobile, `${slug}__${theme}__mobile.png`, true);
				await mobile.context().close();
			}

			for (const interaction of INTERACTIONS.filter((i) => i.slug === slug)) {
				const active = await openPage(browser, theme, interaction.viewport ?? DESKTOP, route);
				await interaction.run(active);
				const name = `${slug}__${interaction.state}__${theme}.png`;
				if (interaction.shot) {
					await active
						.locator(interaction.shot)
						.first()
						.screenshot({ path: join(outDir, name), animations: "disabled" });
					shots.push(name);
				} else {
					await shoot(active, name, false);
				}
				await active.context().close();
			}
		}
	}

	const failedChecks: string[] = [];
	let aborted = false;
	for (const check of checkList) {
		if (aborted) break;
		for (const theme of THEMES) {
			const page = await openPage(
				browser,
				theme,
				check.viewport,
				check.route,
				check.touch,
				check.javaScript,
				check.initScript,
			);
			const prefix = `${check.name} [${theme}]`;
			const misses: string[] = [];
			// Fail fast when the touch context doesn't actually emulate a coarse pointer.
			const coarse = check.touch ? await isCoarse(page) : true;
			if (!coarse) {
				misses.push("pointer: coarse was not active; touch emulation failed");
			} else {
				// A crashed check (usually a Playwright timeout) is a failed check, not a stack
				// trace; --keep-going records it and moves on to the remaining checks. The
				// rejection handler replaces try/catch, which the functional lint layer bans.
				// Mid-state element shots are named after the state tag the measure passes in.
				const capture: Capture = async (state, selector) => {
					const name = `check-${check.name}__${state}__${theme}.png`;
					// Finishing a scroll timeline detaches its mask from the scroll position.
					const animations = check.name === "scroll-fade" ? "allow" : "disabled";
					await page
						.locator(selector)
						.first()
						.screenshot({ path: join(outDir, name), animations });
					shots.push(name);
				};
				const outcome = await prepareAndMeasure(browser, check, theme, page, prefix, capture).then(
					(messages) => ({ messages, crash: null as unknown }),
					(crash: unknown) => ({ messages: [] as string[], crash }),
				);
				misses.push(...outcome.messages);
				if (outcome.crash !== null) {
					misses.push(`crashed: ${crashText(outcome.crash)}`);
					if (!keepGoing) {
						aborted = true;
						break;
					}
				}
			}
			failedChecks.push(...misses.map((failure) => `${prefix}: ${failure}`));
			await shoot(page, `check-${check.name}__${theme}.png`, false);
			if (check.touch && check.name === "tap-hit-area-toolbar") {
				// For the reviewer's eyes: outline the invisible hit areas on the toolbar.
				// TAP_HOSTS is a comma list, so it must go through :is() — `a, b::after` would
				// style only the last host.
				await page.addStyleTag({ content: `:is(${TAP_HOSTS})::after { outline: 1px dashed red; }` });
				await page.locator("#button-toolbar-demo").scrollIntoViewIfNeeded();
				await shoot(page, `check-tap-debug__${theme}.png`, false);
				// A broken debug style must fail loudly, not produce a passing screenshot.
				const outlineStyle = await page.evaluate(() => {
					const button = document.querySelector<HTMLElement>('#button-toolbar-demo button[aria-label="settings"]');
					return button ? getComputedStyle(button, "::after").outlineStyle : null;
				});
				if (outlineStyle !== "dashed") {
					failedChecks.push(
						`${prefix}: tap debug outline did not apply (::after outlineStyle is ${JSON.stringify(outlineStyle)})`,
					);
				}
			}
			await page.context().close();
		}
	}

	await browser.close();
	await server.stop();

	log(`${String(shots.length)} screenshots in ${outDir}`);
	log(errors.length === 0 ? "no console errors" : `${String(errors.length)} console errors:`);
	for (const error of errors) log(`  ${error}`);
	log(
		failedChecks.length === 0
			? `all ${String(checkList.length)} style checks pass`
			: `${String(failedChecks.length)} failed checks:`,
	);
	for (const failure of failedChecks) log(`  ${failure}`);
	return errors.length === 0 && failedChecks.length === 0 ? 0 : 1;
};

process.exitCode = await main();
