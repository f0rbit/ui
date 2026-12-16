/**
 * Phase 0.6 / G6 — Astro 7 + @astrojs/solid-js 8 consumer probe.
 *
 * Builds the spike site (astro build) and serves `spike/astro/dist` statically
 * (the built site, as an end consumer would ship it), then drives it with
 * Playwright and asserts the five probe items:
 *
 *   (a) Modal opens on load; a Popover inside it opens on click; one Escape
 *       closes only the Popover, a second Escape closes the Modal.
 *   (b) Tabs work across islands (TabList island vs TabPanel islands); a Tab
 *       without a Tabs parent must not throw (covered by (e)).
 *   (c) Toolbar roving tabindex is correct on load and follows arrow keys.
 *   (d) A Select's server-rendered bound value survives hydration.
 *   (e) Zero console errors / page errors / hydration warnings on load.
 *
 * Run (from the repo root):
 *
 *   UI_ENTRY=spike/entry.tsx bun run build && (cd spike/astro && bun install) && bun spike/probe.ts
 *
 * Screenshots land in /tmp/s2-probe/. Exits non-zero when any check fails.
 * SKIP_BUILD=1 skips `astro build` for fast re-runs against a fresh dist.
 */
import { existsSync, mkdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright";

const ROOT = resolve(import.meta.dirname, "..");
const SITE = join(ROOT, "spike", "astro");
const DIST = join(SITE, "dist");
const SHOTS = "/tmp/s2-probe";

const log = (line: string) => process.stdout.write(`${line}\n`);
const die = (message: string): never => {
	process.stderr.write(`probe: ${message}\n`);
	process.exit(1);
};

if (!existsSync(join(SITE, "node_modules", "astro"))) {
	die("spike/astro is not installed — run: (cd spike/astro && bun install)");
}

if (process.env.SKIP_BUILD !== "1") {
	log("probe: astro build…");
	const proc = Bun.spawn(["bunx", "astro", "build"], { cwd: SITE, stdout: "inherit", stderr: "inherit" });
	const code = await proc.exited;
	if (code !== 0) die(`astro build failed (exit ${String(code)})`);
}
if (!existsSync(join(DIST, "index.html"))) {
	die("spike/astro/dist/index.html missing — run the build");
}

const server = Bun.serve({
	port: 0,
	fetch: (request) => {
		const { pathname } = new URL(request.url);
		const candidate = join(DIST, decodeURIComponent(pathname));
		if (!candidate.startsWith(DIST)) return new Response("forbidden", { status: 403 });
		const asDirectory = existsSync(candidate) && statSync(candidate).isDirectory();
		const file = asDirectory ? join(candidate, "index.html") : candidate;
		return existsSync(file) ? new Response(Bun.file(file)) : new Response("not found", { status: 404 });
	},
});
const origin = `http://localhost:${String(server.port)}`;

type Result = { id: string; ok: boolean; detail: string };
const results: Result[] = [];
const record = (id: string, ok: boolean, detail = "") => {
	results.push({ id, ok, detail });
	log(`${ok ? "PASS" : "FAIL"}  ${id}${!ok && detail ? ` — ${detail}` : ""}`);
};

const problems: string[] = [];
const watchConsole = (page: Page, where: string) => {
	page.on("console", (message) => {
		const text = message.text();
		if (message.type() === "error" || (message.type() === "warning" && /hydrat|mismatch/i.test(text))) {
			problems.push(`${where} console ${message.type()}: ${text}`);
		}
	});
	page.on("pageerror", (error) => {
		problems.push(`${where} pageerror: ${error.message}`);
	});
};

const visible = async (page: Page, selector: string, timeout = 5000): Promise<boolean> => {
	const locator = page.locator(selector);
	try {
		await locator.waitFor({ state: "visible", timeout });
		return true;
	} catch {
		return false;
	}
};

const detached = async (page: Page, selector: string, timeout = 5000): Promise<boolean> => {
	try {
		await page.locator(selector).waitFor({ state: "detached", timeout });
		return true;
	} catch {
		return false;
	}
};

const evalGet = async <T,>(page: Page, run: () => T): Promise<T | undefined> => {
	try {
		return await page.evaluate(run);
	} catch {
		return undefined;
	}
};

const hydrateWait = async (page: Page) => {
	try {
		await page.waitForFunction(
			() => document.querySelectorAll('astro-island[ssr][client="load"]').length === 0,
			undefined,
			{ timeout: 15000 },
		);
	} catch {
		// Astro 7 may mark hydrated islands differently; the interaction checks
		// below decide, so settle and continue rather than aborting here.
		await page.waitForTimeout(1000);
	}
	// Two frames + a beat: rAF-driven roving/focus work (docs-shots settle()).
	await page.evaluate(
		() =>
			new Promise<void>((done) => {
				requestAnimationFrame(() => requestAnimationFrame(() => done()));
			}),
	);
	await page.waitForTimeout(250);
};

mkdirSync(SHOTS, { recursive: true });

// --- (d, pre-hydration) the SERVED HTML shows the bound value before any JS runs.
const html = await (await fetch(origin + "/")).text();
const selectHtml = (/<select[^>]*id="probe-select"[\s\S]*?<\/select>/.exec(html)?.at(0) ?? "").replace(/\s+/g, " ");
const twoOption = (selectHtml.match(/<option[^>]*>/g) ?? []).find((option) => /value="two"/.test(option));
record("d1-select-ssr-bound-value", twoOption !== undefined && /selected/.test(twoOption ?? ""), `select markup: ${selectHtml.slice(0, 200)}`);
record("d0-section-ssr-slot", html.includes('id="probe-section-body"'));

const browser = await chromium.launch();
const context = await browser.newContext({
	viewport: { width: 1280, height: 900 },
	reducedMotion: "reduce",
});
const page = await context.newPage();
watchConsole(page, "main");

await page.goto(origin + "/", { waitUntil: "networkidle" });
await hydrateWait(page);

// --- (a) Modal opens on load.
const dialog = page.locator("dialog.modal");
const modalOpen = await visible(page, "dialog.modal");
record("a1-modal-opens-on-load", modalOpen);
await page.screenshot({ path: join(SHOTS, "01-initial-modal.png") });

// --- (a) Popover inside the Modal opens on click.
const panelSelector = ".popover-panel";
let popoverOpen = false;
if (modalOpen) {
	try {
		await page.locator("#probe-popover-trigger").click({ timeout: 5000 });
	} catch (error) {
		problems.push(`popover trigger click: ${error instanceof Error ? error.message : String(error)}`);
	}
	popoverOpen = await visible(page, panelSelector);
}
record("a2-popover-opens-in-modal", popoverOpen);
if (popoverOpen) await page.screenshot({ path: join(SHOTS, "02-popover-in-modal.png") });

// --- (a) Escape #1 closes ONLY the popover; the Modal stays open.
if (popoverOpen) await page.keyboard.press("Escape");
const popoverGone = popoverOpen ? await detached(page, panelSelector) : false;
const modalStillOpen = await visible(page, "dialog.modal", 1000);
record("a3-escape-closes-popover-only", popoverOpen && popoverGone && modalStillOpen);

// --- (a) Escape #2 closes the Modal.
await page.keyboard.press("Escape");
const modalGone = await detached(page, "dialog.modal");
record("a4-second-escape-closes-modal", modalOpen && modalGone);

// --- (b) Tabs across islands.
const tabState = () =>
	evalGet(page, () => ({
		alphaSelected: document.getElementById("probe-tab-alpha")?.getAttribute("aria-selected"),
		betaSelected: document.getElementById("probe-tab-beta")?.getAttribute("aria-selected"),
		panelAlphaShown: !(document.getElementById("probe-panel-alpha")?.hidden ?? true),
		panelBetaShown: !(document.getElementById("probe-panel-beta")?.hidden ?? true),
	}));
const initialTabs = await tabState();
record(
	"b1-tabs-initial-across-islands",
	initialTabs?.alphaSelected === "true" && initialTabs.panelAlphaShown === true && initialTabs.panelBetaShown === false,
	JSON.stringify(initialTabs ?? null),
);
if (initialTabs?.alphaSelected === "true") {
	try {
		await page.locator("#probe-tab-beta").click({ timeout: 5000 });
	} catch (error) {
		problems.push(`beta tab click: ${error instanceof Error ? error.message : String(error)}`);
	}
	await page
		.waitForFunction(() => document.getElementById("probe-tab-beta")?.getAttribute("aria-selected") === "true", undefined, {
			timeout: 5000,
		})
		.catch(() => undefined);
}
const switchedTabs = await tabState();
record(
	"b2-tabs-switch-cross-island",
	switchedTabs?.betaSelected === "true" && switchedTabs.panelBetaShown === true && switchedTabs.panelAlphaShown === false,
	JSON.stringify(switchedTabs ?? null),
);
await page.screenshot({ path: join(SHOTS, "03-tabs-beta.png") });

// --- (c) Toolbar roving tabindex.
const roving = () =>
	evalGet(page, () =>
		["probe-tb-undo", "probe-tb-redo", "probe-tb-save"].map((id) => ({
			id,
			tabindex: document.getElementById(id)?.getAttribute("tabindex"),
		})),
	);
const initialRoving = await roving();
record(
	"c1-toolbar-initial-tabstop",
	initialRoving !== undefined &&
		initialRoving.every((entry) => entry.tabindex === (entry.id === "probe-tb-undo" ? "0" : "-1")),
	JSON.stringify(initialRoving ?? null),
);
if (initialRoving !== undefined) {
	await page.locator("#probe-tb-undo").focus();
	await page.keyboard.press("ArrowRight");
	const afterArrow = await roving();
	const focused = await evalGet(page, () => document.activeElement?.id ?? null);
	record(
		"c2-toolbar-arrow-roving",
		focused === "probe-tb-redo" &&
			afterArrow !== undefined &&
			afterArrow.every((entry) => entry.tabindex === (entry.id === "probe-tb-redo" ? "0" : "-1")),
		`focused=${String(focused)} ${JSON.stringify(afterArrow ?? null)}`,
	);
}

// --- (d) The Select value after hydration is still the SSR-bound value.
const selectValue = await evalGet(page, () => {
	const el = document.getElementById("probe-select");
	return el instanceof HTMLSelectElement ? el.value : null;
});
record("d2-select-value-after-hydration", selectValue === "two", `value=${String(selectValue)}`);

// --- extras: fields and the Section slot survive hydration.
const fields = await evalGet(page, () => ({
	input: document.getElementById("probe-input")?.value ?? null,
	textarea: document.getElementById("probe-textarea")?.value ?? null,
	checkbox: document.getElementById("probe-checkbox") !== null,
}));
record(
	"g1-fields-hydrated",
	fields?.input === "prefilled" && fields?.textarea === "prefilled text" && fields?.checkbox === true,
	JSON.stringify(fields ?? null),
);
const bound = await evalGet(page, () => ({
	reactive: document.getElementById("probe-bound-textarea")?.value ?? null,
	static: document.getElementById("probe-static-textarea")?.value ?? null,
	select: document.getElementById("probe-bound-select")?.value ?? null,
}));
record(
	"g2-bound-textarea-survives-hydration",
	bound?.reactive === "Ship the release notes.\nThen tag v0.2.4." && bound.static === "plain text" && bound.select === "2",
	JSON.stringify(bound ?? null),
);
const sectionBody = await evalGet(page, () => document.getElementById("probe-section-body")?.textContent ?? null);
record("f1-section-slot-hydrated", sectionBody?.includes("Section body from the slot") === true, String(sectionBody));

await page.screenshot({ path: join(SHOTS, "04-final-page.png"), fullPage: true });

// --- (e) Zero console errors / page errors / hydration warnings.
record("e1-no-console-errors", problems.length === 0, problems.join(" | "));

await browser.close();
server.stop(true);

const failed = results.filter((result) => !result.ok);
log("");
log(`${String(results.length - failed.length)}/${String(results.length)} checks passed`);
for (const result of failed) log(`  FAILED: ${result.id}${result.detail ? ` — ${result.detail}` : ""}`);
process.exit(failed.length === 0 ? 0 : 1);
