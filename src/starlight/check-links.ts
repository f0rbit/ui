/**
 * May break in minor releases until Starlight reaches 1.0.
 */
import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

export type LinkFinding = { page: string; link: string; message: string };

export type LinkReport = {
	/** HTML pages read. */
	pages: number;
	/** Internal links checked, each counted once per page. */
	links: number;
	findings: readonly LinkFinding[];
};

export type LinkOptions = {
	/** The built site. */
	dist: string;
	/** Astro's `base`. */
	base: string;
};

type Tag = { name: string; attributes: ReadonlyMap<string, string> };
type Page = { url: string; ids: ReadonlySet<string>; links: readonly string[] };
type Site = { prefix: string; files: ReadonlySet<string>; pages: ReadonlyMap<string, Page> };

const ORIGIN = "http://docs-kit.invalid";

// Comments hide their contents; scripts and styles keep only their opening tag, for its `src`.
const hidden = /<!--[\s\S]*?-->|(<(script|style)\b(?:"[^"]*"|'[^']*'|[^"'>])*>)[\s\S]*?<\/\2\s*>/gi;
const tag = /<([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>/g;
const attribute = /([^\s"'=<>/`]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
const external = /^\s*(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

const named: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

const decodeEntities = (text: string): string =>
	text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (whole, entity: string) => {
		if (!entity.startsWith("#")) return named[entity.toLowerCase()] ?? whole;
		const code = /^#x/i.test(entity) ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
		return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
	});

// Unlike decodeURIComponent, never fails on a malformed sequence.
const decodePercent = (text: string): string =>
	text.replace(/(?:%[0-9a-f]{2})+/gi, (run) => Buffer.from(run.replaceAll("%", ""), "hex").toString("utf8"));

const tags = (html: string): readonly Tag[] =>
	[...html.replace(hidden, "$1").matchAll(tag)].map((found) => ({
		name: found.slice(1, 2).join("").toLowerCase(),
		attributes: new Map(
			[...found.slice(2).join("").matchAll(attribute)].map((pair) => [
				pair.slice(1, 2).join("").toLowerCase(),
				// At most one of the three value groups matched; `join` drops the others.
				decodeEntities(pair.slice(2).join("")),
			]),
		),
	}));

const refresh = (attributes: ReadonlyMap<string, string>): string | undefined =>
	attributes.get("http-equiv")?.toLowerCase() === "refresh"
		? /url=\s*(.*)$/i.exec(attributes.get("content") ?? "")?.[1]
		: undefined;

const linkOf = ({ name, attributes }: Tag): string | undefined => {
	if (name === "a" || name === "area") return attributes.get("href");
	// @astrojs/sitemap writes the file this points at after the check has run.
	if (name === "link") return attributes.get("rel") === "sitemap" ? undefined : attributes.get("href");
	if (name === "meta") return refresh(attributes);
	return attributes.get("src");
};

const readPage = (url: string, html: string): Page => {
	const found = tags(html);
	const ids = found.flatMap(({ name, attributes }) => {
		const id = attributes.get("id") ?? (name === "a" ? attributes.get("name") : undefined);
		return id === undefined ? [] : [id];
	});
	const links = found.flatMap((element) => {
		const link = linkOf(element);
		return link === undefined || external.test(link) ? [] : [link];
	});
	return { url, ids: new Set(ids), links: [...new Set(links)] };
};

/** The file a static host serves for a path below the base. */
const fileFor = (files: ReadonlySet<string>, path: string): string | undefined => {
	const candidates =
		path === "" || path.endsWith("/") ? [`${path}index.html`] : [path, `${path}/index.html`, `${path}.html`];
	return candidates.find((candidate) => files.has(candidate));
};

/** Why `link` on `page` does not resolve, or undefined when it does. */
const fault = (site: Site, page: Page, link: string): string | undefined => {
	const url = new URL(link, `${ORIGIN}${page.url}`);
	const path = decodePercent(url.pathname);
	const inside = path === site.prefix || path.startsWith(`${site.prefix}/`);
	if (!inside) return `outside the base ${site.prefix}/`;
	const file = fileFor(site.files, path.slice(site.prefix.length + 1));
	if (file === undefined) return "no such page or file";
	const target = site.pages.get(file);
	const raw = url.hash.slice(1).split(":~:")[0] ?? "";
	const id = decodePercent(raw);
	if (target === undefined || id === "" || id.toLowerCase() === "top") return undefined;
	return target.ids.has(raw) || target.ids.has(id) ? undefined : `no element with id "${id}"`;
};

const pageUrl = (prefix: string, file: string): string => `${prefix}/${file.replace(/(^|\/)index\.html$/, "$1")}`;

const listFiles = (dir: string): Promise<readonly string[]> =>
	readdir(dir, { recursive: true, withFileTypes: true }).then(
		(entries) =>
			entries
				.filter((entry) => entry.isFile())
				.map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join("/"))
				.toSorted(),
		() => [],
	);

const nothing = (dist: string, message: string): LinkFinding => ({ page: dist, link: "", message });

/** Checks every internal link, asset and anchor of a built static site. Nothing is fetched. */
const checkLinks = async ({ dist, base }: LinkOptions): Promise<LinkReport> => {
	const trimmed = base.replace(/^\/+|\/+$/g, "");
	const prefix = trimmed === "" ? "" : `/${trimmed}`;
	const files = await listFiles(dist);
	const pages = new Map(
		await Promise.all(
			files
				.filter((file) => file.endsWith(".html"))
				.map(async (file) => {
					const html = await readFile(join(dist, file), "utf8");
					return [file, readPage(pageUrl(prefix, file), html)] as const;
				}),
		),
	);
	if (pages.size === 0) {
		return { pages: 0, links: 0, findings: [nothing(dist, "no HTML pages found: nothing was checked")] };
	}
	const site: Site = { prefix, files: new Set(files), pages };
	const links = [...pages.values()].reduce((total, page) => total + page.links.length, 0);
	const broken = [...pages.values()].flatMap((page) =>
		page.links.flatMap((link) => {
			const message = fault(site, page, link);
			return message === undefined ? [] : [{ page: page.url, link, message }];
		}),
	);
	const findings = links === 0 ? [nothing(dist, "no internal links found: nothing was checked")] : broken;
	return { pages: pages.size, links, findings };
};

export { checkLinks as check_links };
