import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { check_links } from "../src/starlight/check-links";
import { docsKit } from "../src/starlight/index";

const temps: string[] = [];

const site = async (files: Readonly<Record<string, string>>): Promise<string> => {
	const dir = await mkdtemp(join(tmpdir(), "kit-links-"));
	temps.push(dir);
	await Promise.all(
		Object.entries(files).map(async ([path, text]) => {
			await mkdir(dirname(join(dir, path)), { recursive: true });
			await writeFile(join(dir, path), text);
		}),
	);
	return dir;
};

afterAll(() => Promise.all(temps.map((dir) => rm(dir, { recursive: true, force: true }))));

const anchor = (href: string): string => `<a href="${href}">x</a>`;
const page = (body: string): string => `<!doctype html><html><body>${body}</body></html>`;

/** The links reported as broken for a page at `components/dropdown/` of a site with a few targets. */
const broken = async (body: string, base = "/ui"): Promise<readonly string[]> => {
	const dist = await site({
		"index.html": page(`<h1 id="_top">Home</h1>`),
		// The `#rows` link always resolves, so that a body of skipped links still leaves something to check.
		"components/dropdown/index.html": page(`<h2 id="rows">Rows</h2>${anchor("#rows")}${body}`),
		"components/context-menu/index.html": page(
			`<h2 id="a b">A</h2><h2 id="café">B</h2><h2 id='x&amp;y'>C</h2><a name="old-name"></a>`,
		),
		"flat.html": page("flat"),
		"llms.txt": "docs",
		"favicon.svg": "<svg/>",
		"my file.png": "png",
		"_astro/app.js": "",
	});
	const report = await check_links({ dist, base });
	return report.findings.map((finding) => finding.link);
};

describe("check_links: links that resolve", () => {
	test.each([
		"/ui",
		"/ui/",
		"/ui/components/context-menu",
		"/ui/components/context-menu/",
		"/ui/components/context-menu/index.html",
		"/ui/flat",
		"/ui/llms.txt",
		"/ui/favicon.svg",
		"/ui/my%20file.png",
		"../context-menu/",
		"../../llms.txt",
		"#rows",
		"#",
		"#top",
		"",
		"?q=1#rows",
		"/ui/#_top",
		"/ui/components/context-menu/#a%20b",
		"/ui/components/context-menu/#caf%C3%A9",
		"/ui/components/context-menu/#café",
		"/ui/components/context-menu/#x&amp;y",
		"/ui/components/context-menu/#old-name",
		"/ui/favicon.svg#icon",
		"/ui/components/context-menu/?tab=1&amp;b=2#old-name",
	])("%s", async (href) => {
		expect(await broken(anchor(href))).toEqual([]);
	});

	test.each([
		"https://github.com/f0rbit/ui",
		"http://example.invalid/nope",
		"//cdn.example.com/x.js",
		"mailto:a@b.c",
		"tel:123",
		"data:text/plain,x",
		"javascript:void(0)",
	])("skips %s", async (href) => {
		expect(await broken(anchor(href))).toEqual([]);
	});

	test("ignores markup inside comments, scripts, styles and attribute values", async () => {
		const body = `
			<!-- <a href="/nope">x</a> -->
			<script>const a = '<a href="/nope">';</script>
			<style>a::after { content: '<a href="/nope">'; }</style>
			<astro-island props='<a href="/nope">' data-href="/nope"></astro-island>
			<pre><code>&lt;a href="/nope"&gt;</code></pre>`;
		expect(await broken(body)).toEqual([]);
	});

	test("leaves the sitemap link alone, because it is written after the check", async () => {
		expect(await broken(`<link rel="sitemap" href="/ui/sitemap-index.xml">`)).toEqual([]);
	});

	test("accepts every link under base /", async () => {
		expect(await broken(anchor("/components/context-menu") + anchor("/llms.txt"), "/")).toEqual([]);
	});

	test.each(["ui", "/ui", "/ui/", "ui/"])("treats base %s the same way", async (base) => {
		expect(await broken(anchor("/ui/llms.txt") + anchor("/llms.txt"), base)).toEqual(["/llms.txt"]);
	});
});

describe("check_links: broken links", () => {
	// The shapes of the four 404s on ui's live docs: theming, collapsible, json-tree and dropdown.
	test.each(["/css/tokens/", "/components/accordion", "/components/tree/", "/components/context-menu"])(
		"missing base: %s",
		async (href) => {
			expect(await broken(anchor(href))).toEqual([href]);
		},
	);

	test.each([
		"/uicomponents/context-menu",
		"../../../llms.txt",
		"/ui/components/nope/",
		"/ui/nope.txt",
		"/ui/llms.txt/",
		"/ui/flat/",
		"./context-menu.mdx",
		"../context-menu.mdx",
		"#nope",
		"/ui/components/context-menu/#nope",
		"/ui/#rows",
		"%E0%A4%A",
	])("%s", async (href) => {
		expect(await broken(anchor(href))).toEqual([href]);
	});

	test("assets and images", async () => {
		const body = `<img src="/ui/nope.png"><script src="/_astro/app.js"></script><link rel="stylesheet" href="/ui/_astro/nope.css">`;
		expect(await broken(body)).toEqual(["/ui/nope.png", "/_astro/app.js", "/ui/_astro/nope.css"]);
	});

	test("unquoted and single-quoted attributes", async () => {
		expect(await broken(`<a class=x href=/ui/a>x</a><a title="1 > 0" href='/ui/b'>x</a>`)).toEqual(["/ui/a", "/ui/b"]);
	});

	test("reports the page, the link and the reason, once per page", async () => {
		const dist = await site({
			"a/index.html": page(anchor("/ui/b/") + anchor("/ui/b/") + anchor("/b") + anchor("#gone")),
		});
		const report = await check_links({ dist, base: "/ui" });
		expect(report.findings).toEqual([
			{ page: "/ui/a/", link: "/ui/b/", message: "no such page or file" },
			{ page: "/ui/a/", link: "/b", message: "outside the base /ui/" },
			{ page: "/ui/a/", link: "#gone", message: 'no element with id "gone"' },
		]);
		expect(report).toMatchObject({ pages: 1, links: 3 });
	});
});

/** The page Astro writes for a configured redirect. */
const redirect = (to: string): string =>
	`<!doctype html><title>Redirecting to: ${to}</title><meta http-equiv="refresh" content="0;url=${to}"><link rel="canonical" href="${to}"><body><a href="${to}">go</a></body>`;

describe("check_links: redirects", () => {
	test("a link to a redirect page passes and the redirect's target is checked", async () => {
		const dist = await site({
			"index.html": page(anchor("/ui/old")),
			"old/index.html": redirect("/ui/new/"),
			"new/index.html": page("new"),
			"stale/index.html": redirect("/new/"),
		});
		const report = await check_links({ dist, base: "/ui" });
		expect(report.findings).toEqual([{ page: "/ui/stale/", link: "/new/", message: "outside the base /ui/" }]);
	});

	test("an anchor on a redirect page is lost, so it is reported", async () => {
		const dist = await site({
			"index.html": page(anchor("/ui/old/#part")),
			"old/index.html": redirect("/ui/new/"),
			"new/index.html": page(`<h2 id="part">Part</h2>`),
		});
		const report = await check_links({ dist, base: "/ui" });
		expect(report.findings.map((finding) => finding.link)).toEqual(["/ui/old/#part"]);
	});
});

describe("check_links: nothing to check is a finding", () => {
	test("a missing directory", async () => {
		const dir = await site({});
		const report = await check_links({ dist: join(dir, "nope"), base: "/" });
		expect(report.pages).toBe(0);
		expect(report.findings.map((finding) => finding.message)).toEqual(["no HTML pages found: nothing was checked"]);
	});

	test("a site with no internal links", async () => {
		const dist = await site({ "index.html": page(anchor("https://example.com")) });
		const report = await check_links({ dist, base: "/" });
		expect(report).toMatchObject({ pages: 1, links: 0 });
		expect(report.findings.map((finding) => finding.message)).toEqual(["no internal links found: nothing was checked"]);
	});
});

type Hooks = Record<string, (params: unknown) => unknown>;

/** Runs the plugin's hooks as Astro would, up to the end of a build of `dist`. */
const buildDone = async (dist: string): Promise<{ failure: string; errors: readonly string[] }> => {
	const root = await site({ "mark.svg": "<svg/>", "package.json": `{"version":"1.0.0"}` });
	const integrations: { hooks: Hooks }[] = [];
	const errors: string[] = [];
	const plugin = docsKit({ name: "x", mark: "mark.svg", package: "package.json", links: [] });
	const setup = plugin.hooks["config:setup"] as unknown as (params: unknown) => Promise<void>;
	await setup({
		config: {},
		astroConfig: { root: Bun.pathToFileURL(`${root}/`) },
		updateConfig: () => undefined,
		addIntegration: (integration: { hooks: Hooks }) => integrations.push(integration),
	});
	const hooks = integrations.at(0)?.hooks;
	await hooks?.["astro:config:done"]?.({ config: { base: "/ui" } });
	const logger = { info: () => undefined, error: (text: string) => errors.push(text) };
	const failure = await Promise.resolve(
		hooks?.["astro:build:done"]?.({ dir: Bun.pathToFileURL(`${dist}/`), logger }),
	).then(
		() => "",
		(error: unknown) => String(error),
	);
	return { failure, errors };
};

describe("docsKit build hook", () => {
	test("passes a site whose links resolve", async () => {
		const dist = await site({ "index.html": page(anchor("/ui/")) });
		expect(await buildDone(dist)).toEqual({ failure: "", errors: [] });
	});

	test("fails the build and prints the page and link", async () => {
		const dist = await site({ "index.html": page(anchor("/css/tokens/")) });
		const result = await buildDone(dist);
		expect(result.failure).toBe("Error: docsKit: 1 broken link");
		expect(result.errors).toEqual(["/ui/: /css/tokens/ (outside the base /ui/)"]);
	});
});
