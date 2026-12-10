/**
 * `bun run docs:shots [--out <dir>] [--only <slug,slug>]`: screenshots of the BUILT docs (docs/dist,
 * so run `bun run docs:build` first), served under /ui/ like GitHub Pages.
 *
 * - every page, light + dark, 1280px, full page: `<slug>__<theme>.png`
 * - MOBILE_PAGES at 390px: `<slug>__<theme>__mobile.png`
 * - interaction states (INTERACTIONS): `<slug>__<state>__<theme>.png`
 *
 * - CHECKS: computed-style regression checks (docs cascade, the 390px Starlight header, component
 *   sizes), in both themes; each also saves a viewport shot `check-<name>__<theme>.png`
 *
 * Every page load is checked for console errors and uncaught exceptions (hydration breakage shows
 * up there). Console errors and failed checks are listed at the end and the script exits 1.
 * Pages load with reduced motion, so count-ups and entrance animations show their final state.
 */
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { type Browser, type Page, chromium } from "playwright";

type Theme = "light" | "dark";
type Interaction = { slug: string; state: string; run: (page: Page) => Promise<void> };
type Viewport = { width: number; height: number };
/** `measure` runs in the page and returns what it saw; `failures` turns that into messages (empty = pass). */
type Check = {
	name: string;
	route: string;
	viewport: Viewport;
	measure: (page: Page) => Promise<Record<string, unknown>>;
	failures: (seen: Record<string, unknown>) => string[];
};

const ROOT = resolve(import.meta.dirname, "..");
const DIST = join(ROOT, "docs", "dist");
const BASE = "/ui";
const THEMES: Theme[] = ["light", "dark"];
const DESKTOP = { width: 1280, height: 900 };
const MOBILE = { width: 390, height: 844 };
// Every component page ends in a PropsTable, so these also cover the stacked props layout.
const MOBILE_PAGES = new Set(["data-table", "banner", "mini-chart", "card"]);

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
	const index = args.indexOf(name);
	return index === -1 ? undefined : args.at(index + 1);
};
const outDir = resolve(flag("--out") ?? join(ROOT, "docs", ".shots"));
const only = flag("--only")?.split(",");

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

const openPage = async (browser: Browser, theme: Theme, viewport: Viewport, route: string) => {
	const context = await browser.newContext({
		viewport,
		deviceScaleFactor: 1,
		colorScheme: theme,
		reducedMotion: "reduce",
	});
	await context.addInitScript((t) => {
		localStorage.setItem("starlight-theme", t);
	}, theme);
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
	await page.waitForFunction(
		() => document.querySelectorAll('astro-island[ssr][client="load"]').length === 0,
		undefined,
		{
			timeout: 10_000,
		},
	);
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
];

const expectEqual = (label: string, actual: unknown, expected: unknown): string[] =>
	JSON.stringify(actual) === JSON.stringify(expected)
		? []
		: [`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`];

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

const CHECKS: Check[] = [
	{
		// Starlight's chrome relies on its own reset winning over the library reset (critic pass 2 regression).
		name: "header-390",
		route: `${BASE}/components/button/`,
		viewport: MOBILE,
		measure: (page) =>
			page.evaluate(() => {
				const menuIcons = [...document.querySelectorAll("starlight-menu-button button svg")].filter(
					(el) => getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0,
				).length;
				const search = document.querySelector("site-search button svg");
				return { menuIcons, searchIcon: search ? getComputedStyle(search).width : null };
			}),
		failures: (seen) => [
			...expectEqual("visible menu icons", seen.menuIcons, 1),
			...expectEqual("search icon width", seen.searchIcon, "20px"),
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
		measure: async (page) => {
			await page.getByRole("button", { name: "open basic modal" }).click();
			await page.getByRole("dialog").filter({ hasText: "basic modal" }).waitFor({ state: "visible" });
			return page.evaluate(() => {
				const body = document.querySelector(".modal .modal-body");
				const probe = document.createElement("span");
				probe.style.color = "var(--fg)";
				document.body.append(probe);
				const fg = getComputedStyle(probe).color;
				probe.remove();
				return { body: body ? getComputedStyle(body).color : null, fg };
			});
		},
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
		measure: async (page) => {
			const section = page.locator("#dropdown-shortcuts-demo");
			await section.scrollIntoViewIfNeeded();
			await section.getByRole("button", { name: "commands" }).click();
			await section.locator(".dropdown-menu").waitFor({ state: "visible" });
			return page.evaluate(() => {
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
			});
		},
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
];

const wanted = (slug: string) => !only || only.includes(slug);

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
				const active = await openPage(browser, theme, DESKTOP, route);
				await interaction.run(active);
				await shoot(active, `${slug}__${interaction.state}__${theme}.png`, false);
				await active.context().close();
			}
		}
	}

	const failedChecks: string[] = [];
	for (const check of only ? [] : CHECKS) {
		for (const theme of THEMES) {
			const page = await openPage(browser, theme, check.viewport, check.route);
			const seen = await check.measure(page);
			log(`check ${check.name} [${theme}]: ${JSON.stringify(seen)}`);
			failedChecks.push(...check.failures(seen).map((failure) => `${check.name} [${theme}]: ${failure}`));
			await shoot(page, `check-${check.name}__${theme}.png`, false);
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
			? `all ${String(CHECKS.length)} style checks pass`
			: `${String(failedChecks.length)} failed checks:`,
	);
	for (const failure of failedChecks) log(`  ${failure}`);
	return errors.length === 0 && failedChecks.length === 0 ? 0 : 1;
};

process.exitCode = await main();
