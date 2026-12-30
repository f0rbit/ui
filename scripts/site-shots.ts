/**
 * `bun scripts/site-shots.ts --dist <dir> --base </path> --out <dir> [--only <slug,slug>]`: screenshots
 * every page of a built site at 1280 and 390, light and dark, as `<slug>__<theme>__<width>.png`.
 * Exits 1 on any console error. Also the static server behind `test/kit/run.ts`.
 */
import { existsSync, mkdirSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { type Browser, chromium } from "playwright";

type Theme = "light" | "dark";
type Shot = { readonly slug: string; readonly url: string; readonly width: number; readonly theme: Theme };

const WIDTHS = [1280, 390];
const THEMES: Theme[] = ["light", "dark"];

/** Serves `dist` under `base`, as GitHub Pages does. `strict` answers 404 to a directory without its slash. */
export const serveDist = (dist: string, base: string, options: { strict?: boolean } = {}) => {
	const name = base.replace(/^\/+|\/+$/g, "");
	const prefix = name === "" ? "/" : `/${name}/`;
	const root = resolve(dist);

	const respond = (pathname: string): Response => {
		if (!pathname.startsWith(prefix)) return new Response("not found", { status: 404 });
		const path = join(root, decodeURIComponent(pathname.slice(prefix.length)));
		if (path !== root && !path.startsWith(`${root}${sep}`)) {
			return new Response("forbidden", { status: 403 });
		}
		const directory = existsSync(path) && statSync(path).isDirectory();
		if (directory && !pathname.endsWith("/")) {
			return options.strict
				? new Response("missing trailing slash", { status: 404 })
				: new Response(null, { status: 301, headers: { location: `${pathname}/` } });
		}
		const file = directory ? join(path, "index.html") : path;
		return existsSync(file) ? new Response(Bun.file(file)) : new Response("not found", { status: 404 });
	};

	const server = Bun.serve({ port: 0, fetch: (request) => respond(new URL(request.url).pathname) });
	return { url: `http://localhost:${String(server.port)}${prefix}`, stop: () => server.stop(true) };
};

const log = (line: string) => process.stdout.write(`${line}\n`);

const slugOf = (route: string): string => route.split("/").filter(Boolean).join("__") || "landing";

const routes = (dist: string): { route: string; slug: string }[] =>
	[...new Bun.Glob("**/*.html").scanSync({ cwd: dist })].toSorted().map((file) => {
		const route = file.replace(/(^|\/)index\.html$/, "$1");
		return { route, slug: slugOf(route.replace(/\.html$/, "")) };
	});

const shoot = async (browser: Browser, shot: Shot, out: string): Promise<string[]> => {
	const context = await browser.newContext({
		viewport: { width: shot.width, height: 900 },
		colorScheme: shot.theme,
		reducedMotion: "reduce",
	});
	const page = await context.newPage();
	const errors: string[] = [];
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text());
	});
	page.on("pageerror", (error) => errors.push(error.message));
	const file = join(out, `${shot.slug}__${shot.theme}__${String(shot.width)}.png`);
	const crashed = await page
		.goto(shot.url, { waitUntil: "networkidle" })
		.then(() => page.screenshot({ path: file, fullPage: true }))
		.then(
			() => [],
			(error: unknown) => [String(error)],
		);
	await context.close();
	return [...errors, ...crashed].map((error) => `${shot.slug} (${shot.theme}, ${String(shot.width)}): ${error}`);
};

const main = async (args: readonly string[]): Promise<number> => {
	const flag = (name: string): string | undefined => {
		const index = args.indexOf(name);
		return index === -1 ? undefined : args.at(index + 1);
	};
	const dist = flag("--dist");
	const base = flag("--base");
	const out = flag("--out");
	if (dist === undefined || base === undefined || out === undefined) {
		log("usage: site-shots.ts --dist <dir> --base </path> --out <dir> [--only <slug,slug>]");
		return 1;
	}
	const only = flag("--only")?.split(",");
	const pages = routes(resolve(dist)).filter((page) => only?.includes(page.slug) ?? true);
	if (pages.length === 0) {
		log(`no pages to shoot in ${dist}`);
		return 1;
	}

	mkdirSync(out, { recursive: true });
	const server = serveDist(dist, base);
	const browser = await chromium.launch();
	const shots = pages.flatMap(({ route, slug }) =>
		WIDTHS.flatMap((width) => THEMES.map((theme): Shot => ({ slug, url: `${server.url}${route}`, width, theme }))),
	);
	const errors = await shots.reduce<Promise<string[]>>(
		async (done, shot) => [...(await done), ...(await shoot(browser, shot, resolve(out)))],
		Promise.resolve([]),
	);
	await browser.close();
	await server.stop();

	errors.forEach(log);
	log(`${String(shots.length)} shots in ${resolve(out)}, ${String(errors.length)} errors`);
	return errors.length === 0 ? 0 : 1;
};

if (import.meta.main) process.exitCode = await main(process.argv.slice(2));
