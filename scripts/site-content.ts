/**
 * `bun scripts/site-content.ts <before> <after> --site <name>`: compares the header, main and footer of an
 * old and a new landing page (a dist directory or an HTML file). Exits 1 unless a row in
 * `site-content/<name>.json` or `common.json` accounts for every old text block and link.
 * echo has no rows: everything on its old page must survive unchanged.
 */
import { join, resolve } from "node:path";
import { z } from "astro/zod";

type Region = "header" | "main" | "footer";
/** `loose` is `text` with a space at every inline element edge, for words that only CSS keeps apart. */
type Block = Readonly<{ region: Region; text: string; loose: string }>;
type Link = Readonly<{ region: Region; url: string }>;
type Page = Readonly<{ blocks: readonly Block[]; links: readonly Link[] }>;
type Frame = Readonly<{ region?: Region; hidden: boolean; closed: boolean; pre: boolean }>;
type Entry = Readonly<{ row: Row; shared: boolean }>;
type Result = Readonly<{ code: number; lines: readonly string[] }>;

const sites = ["corpus", "forge", "runbook", "ui", "echo"];
const verbatim = "echo";
const usage = `usage: site-content.ts <before> <after> --site <${sites.join("|")}>`;

const baseOf = (site: string): string => `https://f0rbit.github.io/${site}/`;

const inline = new Set(
	"a abbr area b bdi bdo br cite code data del dfn em i img ins kbd mark q s samp small span strong sub sup time u var wbr".split(
		" ",
	),
);
const unseen = new Set(["script", "style", "template", "noscript", "title", "desc"]);
const srOnly = /(^|\s)(sr-only|visually-hidden)(\s|$)/;
const noDisplay = /(display\s*:\s*none|visibility\s*:\s*hidden)/i;
const wordy = /[\p{L}\p{N}]/u;
const edge = "\u0001";
/** What a row may write in place of text that changes on its own. */
const tokens: Readonly<Record<string, string>> = {
	"{year}": "\\d{4}",
	"{version}": "\\d+\\.\\d+\\.\\d+",
	"{count}": "\\d+",
};

const entities: Readonly<Record<string, string>> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	nbsp: " ",
	lsquo: "'",
	rsquo: "'",
	ldquo: '"',
	rdquo: '"',
	larr: "←",
	rarr: "→",
	uarr: "↑",
	darr: "↓",
	ndash: "–",
	mdash: "—",
	middot: "·",
	hellip: "…",
	times: "×",
	copy: "©",
};

const decode = (text: string): string =>
	text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, entity: string) => {
		if (!entity.startsWith("#")) return entities[entity] ?? whole;
		const code = /^#x/i.test(entity) ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
		return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
	});

/** Arrows, keys, triangles, ticks and crosses, which a new page draws as icons, and the word joiners
 * around an icon. Neither side of a comparison keeps them. */
const drawn = /[\u2060\u2190-\u21ff\u2300-\u23ff\u25b2-\u25c5\u2713-\u2718]/g;

const normalise = (text: string): string =>
	text
		.normalize("NFC")
		.replace(/[\u200b\u00ad\ufeff]/g, "")
		.replace(drawn, "")
		.replace(/[\u2018\u2019]/g, "'")
		.replace(/[\u201c\u201d]/g, '"')
		.replace(/\u2026/g, "...")
		.replace(/\s+/g, " ")
		.trim();

/** One form for the ways of writing a destination: relative, root-relative, trailing slash, `index.html`. */
const resolveLink = (href: string, site: string): string => {
	const text = href.trim();
	if (!URL.canParse(text, baseOf(site))) return text;
	return new URL(text, baseOf(site)).href.replace(/\/(?:index\.html)?(?=$|[?#])/, "");
};

const regionOf = (tag: string, outer: Region | undefined): Region | undefined => {
	if (tag === "footer" || outer === "footer") return "footer";
	if (tag === "main") return "main";
	return outer ?? (tag === "header" ? "header" : undefined);
};

const concealed = (element: HTMLRewriterTypes.Element): boolean => {
	const tag = element.tagName;
	if (unseen.has(tag)) return true;
	if (tag === "dialog" && !element.hasAttribute("open")) return true;
	if (element.hasAttribute("hidden") && element.getAttribute("type") !== "until-found") return true;
	if (element.getAttribute("aria-hidden") === "true") return true;
	if (srOnly.test(element.getAttribute("class") ?? "")) return true;
	return noDisplay.test(element.getAttribute("style") ?? "");
};

const frameOf = (element: HTMLRewriterTypes.Element, outer: Frame): Frame => {
	const tag = element.tagName;
	return {
		region: regionOf(tag, outer.region),
		hidden: outer.hidden || (outer.closed && tag !== "summary") || concealed(element),
		closed: tag === "details" && !element.hasAttribute("open"),
		pre: outer.pre || tag === "pre",
	};
};

const readPage = (html: string, site: string): Page => {
	const root: Frame = { hidden: false, closed: false, pre: false };
	const stack: Frame[] = [];
	const blocks: Block[] = [];
	const links: Link[] = [];
	const buffer: string[] = [];
	const top = (): Frame => stack.at(-1) ?? root;

	const push = (region: Region | undefined, raw: string): void => {
		const text = normalise(decode(raw.replaceAll(edge, "")));
		const loose = normalise(decode(raw.replaceAll(edge, " ")));
		if (region !== undefined && wordy.test(text)) blocks.push({ region, text, loose });
	};
	const flush = (): void => {
		push(top().region, buffer.splice(0).join(""));
	};
	/** A block element ends the current text block, except inside a code sample. */
	const boundary = (tag: string): void => {
		if (inline.has(tag)) {
			buffer.push(edge);
			return;
		}
		if (top().pre) buffer.push(" ");
		else flush();
	};

	const open = (element: HTMLRewriterTypes.Element): void => {
		const tag = element.tagName;
		const frame = frameOf(element, top());
		// What is hidden does not split the text around it either: an icon's shapes are not blocks.
		const split = (): void => {
			if (!frame.hidden) boundary(tag);
		};
		split();
		if (tag === "br" && !frame.hidden) buffer.push(" ");
		const href = tag === "a" || tag === "area" ? element.getAttribute("href") : null;
		if (href !== null && !frame.hidden && frame.region !== undefined)
			links.push({ region: frame.region, url: resolveLink(decode(href), site) });
		if (tag === "input" && !frame.hidden && element.getAttribute("type") !== "hidden") {
			const shown = ["submit", "button", "reset"].includes(element.getAttribute("type") ?? "")
				? element.getAttribute("value")
				: element.getAttribute("placeholder");
			push(frame.region, shown ?? "");
		}
		if (!element.canHaveContent) return;
		const depth = stack.length;
		stack.push(frame);
		element.onEndTag(() => {
			split();
			// Truncating also closes any child that never had an end tag of its own.
			stack.splice(depth);
		});
	};

	new HTMLRewriter()
		.on("*", { element: open })
		.onDocument({
			text: (chunk) => {
				if (!top().hidden && !top().closed) buffer.push(chunk.text);
			},
		})
		.transform(html);
	flush();
	return { blocks, links };
};

const texts = z.array(z.string().refine((text) => wordy.test(text), "needs a letter or digit")).default([]);
const hrefs = z.array(z.string().min(1)).default([]);

const has = (list: readonly string[]): boolean => list.length > 0;

const places = (regions: readonly Region[]): string => (regions.length ? ` in ${regions.join(" or ")}` : "");

const rowSchema = z
	.strictObject({
		item: z.string().min(1),
		status: z.enum(["kept", "moved", "merged", "corrected", "removed", "added"]),
		reason: z.string().min(1).optional(),
		was: texts,
		now: texts,
		links: hrefs,
		dropped: hrefs,
		in: z.array(z.enum(["header", "main", "footer"])).optional(),
	})
	.superRefine((row, context) => {
		const rules: readonly (readonly [boolean, string])[] = [
			[row.status !== "kept" && row.reason === undefined, `${row.status} needs a reason`],
			[row.status === "kept" && (has(row.now) || has(row.dropped)), "kept cannot have now or dropped"],
			[row.status === "removed" && (has(row.now) || has(row.links)), "removed cannot have now or links"],
			[row.status === "added" && (has(row.was) || has(row.dropped)), "added cannot have was or dropped"],
			[row.status === "added" && !has(row.now) && !has(row.links), "added needs now or links"],
			[
				(row.status === "merged" || row.status === "corrected") && has(row.was) && !has(row.now),
				`${row.status} needs now: the text that replaces was`,
			],
		];
		rules
			.filter(([broken]) => broken)
			.forEach(([, message]) => {
				context.addIssue({ code: "custom", message });
			});
	});

type Row = z.infer<typeof rowSchema>;

const parseRows = (rows: readonly unknown[], shared: boolean): { entries: Entry[]; errors: string[] } => {
	const parsed = rows.map((row) => rowSchema.safeParse(row));
	return {
		entries: parsed.flatMap((result) => (result.success ? [{ row: result.data, shared }] : [])),
		errors: parsed.flatMap((result, index) =>
			result.success
				? []
				: result.error.issues.map(
						(issue) =>
							`invalid ${shared ? "common" : "site"} row ${String(index + 1)}: ${issue.path.join(".")} ${issue.message}`,
					),
		),
	};
};

const words = (text: string): ReadonlySet<string> => new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);

/** Only for the report: what passes is always an exact match. */
const nearest = <T>(wanted: string, found: readonly T[], read: (item: T) => string): T | undefined => {
	const target = words(wanted);
	const score = (item: T): number => {
		const other = words(read(item));
		return (2 * [...target].filter((word) => other.has(word)).length) / (target.size + other.size);
	};
	return found
		.map((item) => ({ item, score: score(item) }))
		.filter((scored) => scored.score > 0)
		.toSorted((a, b) => b.score - a.score)
		.at(0)?.item;
};

const nearText = (wanted: string, after: Page): string => {
	const best = nearest(wanted, after.blocks, (block) => block.text);
	return best ? `\n  nearest new text (${best.region}): "${best.text}"` : "\n  nothing similar on the new page";
};

const nearLink = (wanted: string, after: Page): string => {
	const best = nearest(wanted, after.links, (link) => link.url);
	return best ? `\n  nearest new link (${best.region}): ${best.url}` : "\n  nothing similar on the new page";
};

const source = (text: string): string =>
	text
		.split(/(\{(?:year|version|count)\})/)
		.map((part) => tokens[part] ?? part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
		.join("");

/** The whole block, as `was` and kept text must be. */
const same = (block: string, text: string): boolean => new RegExp(`^${source(text)}$`, "u").test(block);

/** `text` inside `block`, not as part of a longer word. */
const shows = (block: Block, text: string): boolean => {
	const starts = wordy.test(text.slice(0, 1)) || text.startsWith("{") ? "(?<![\\p{L}\\p{N}])" : "";
	const ends = wordy.test(text.slice(-1)) || text.endsWith("}") ? "(?![\\p{L}\\p{N}])" : "";
	const found = new RegExp(`${starts}${source(text)}${ends}`, "u");
	return found.test(block.text) || found.test(block.loose);
};

const unique = <T>(list: readonly T[]): readonly T[] => [...new Set(list)];

const rowFailures = (entry: Entry, before: Page, after: Page, site: string): readonly string[] => {
	const { row, shared } = entry;
	const fail = (message: string): string => `row "${row.item}": ${message}`;
	const was = row.was.map(normalise);
	const wanted = row.links.map((href) => ({ href, url: resolveLink(href, site) }));
	const dropped = row.dropped.map((href) => ({ href, url: resolveLink(href, site) }));
	const claimed = before.blocks.filter((block) => was.some((text) => same(block.text, text)));
	const oldLink = (url: string): readonly Link[] => before.links.filter((link) => link.url === url);
	const matched = claimed.length + [...wanted, ...dropped].flatMap((link) => oldLink(link.url)).length;

	// A common row covers several sites, so it only has to match something.
	const stale = shared
		? []
		: [
				...was
					.filter((text) => !claimed.some((block) => same(block.text, text)))
					.map((text) => fail(`old page has no text "${text}"`)),
				...dropped
					.filter((link) => oldLink(link.url).length === 0)
					.map((link) => fail(`old page has no link "${link.href}"`)),
			];
	const idle = row.status !== "added" && matched === 0 && stale.length === 0 ? [fail("matches nothing")] : [];

	const missingText = (text: string, regions: readonly Region[]): readonly string[] => {
		const found = after.blocks.some(
			(block) => (regions.length === 0 || regions.includes(block.region)) && shows(block, text),
		);
		return found ? [] : [fail(`new page is missing "${text}"${places(regions)}${nearText(text, after)}`)];
	};
	const carried =
		(row.status === "kept" || row.status === "moved") && row.now.length === 0
			? claimed.flatMap((block) => {
					const regions = row.in ?? [block.region];
					const claims = was.filter((text) => same(block.text, text));
					const found = after.blocks.some(
						(next) => regions.includes(next.region) && claims.some((text) => same(next.text, text)),
					);
					return found
						? []
						: [fail(`new page is missing "${block.text}"${places(regions)}${nearText(block.text, after)}`)];
				})
			: [];
	const home = row.in ?? unique(claimed.map((block) => block.region));
	const expected = row.now.map(normalise).flatMap((text) => missingText(text, home));

	const missingLinks = wanted.flatMap(({ href, url }) => {
		const old = unique(oldLink(url).map((link) => link.region));
		const needed: readonly (readonly Region[])[] = row.in || old.length === 0 ? [row.in ?? []] : old.map((r) => [r]);
		return needed.flatMap((regions) => {
			const found = after.links.some(
				(link) => link.url === url && (regions.length === 0 || regions.includes(link.region)),
			);
			return found ? [] : [fail(`new page is missing the link ${href}${places(regions)}${nearLink(url, after)}`)];
		});
	});

	return [...stale, ...idle, ...carried, ...expected, ...missingLinks];
};

const duplicates = (entries: readonly Entry[], site: string): readonly string[] => {
	const items = entries.map(({ row }) => row.item);
	const repeated = unique(items.filter((item, index) => items.indexOf(item) !== index));
	const claims = entries.flatMap(({ row }) => [
		...unique(row.was.map((text) => `"${normalise(text)}"`)).map((key) => ({ key, item: row.item })),
		...unique(row.dropped.map((href) => resolveLink(href, site))).map((key) => ({ key, item: row.item })),
	]);
	const twice = claims.flatMap((claim, index) => {
		const first = claims.findIndex((other) => other.key === claim.key);
		const owner = claims.at(first);
		return first === index || !owner ? [] : [`${claim.key} is claimed by both "${owner.item}" and "${claim.item}"`];
	});
	return [...repeated.map((item) => `row "${item}": duplicate row`), ...twice];
};

const unclaimed = (entries: readonly Entry[], before: Page, after: Page, site: string): readonly string[] => {
	const was = entries.flatMap(({ row }) => row.was.map(normalise));
	const urls = new Set(
		entries.flatMap(({ row }) => [...row.links, ...row.dropped].map((href) => resolveLink(href, site))),
	);
	return unique([
		...before.blocks
			.filter((block) => !was.some((text) => same(block.text, text)))
			.map((block) => `unclaimed ${block.region} text "${block.text}"${nearText(block.text, after)}`),
		...before.links
			.filter((link) => !urls.has(link.url))
			.map((link) => `unclaimed ${link.region} link ${link.url}${nearLink(link.url, after)}`),
	]);
};

const lost = (before: Page, after: Page): readonly string[] =>
	unique([
		...before.blocks
			.filter((old) => !after.blocks.some((next) => next.region === old.region && next.text === old.text))
			.map((old) => `missing ${old.region} text "${old.text}"${nearText(old.text, after)}`),
		...before.links
			.filter((old) => !after.links.some((next) => next.region === old.region && next.url === old.url))
			.map((old) => `missing ${old.region} link ${old.url}${nearLink(old.url, after)}`),
	]);

const empty = (side: string, page: Page): readonly string[] =>
	page.blocks.some((block) => block.region === "main") ? [] : [`${side} page has no text in <main>`];

type Input = Readonly<{
	site: string;
	before: string;
	after: string;
	rows: readonly unknown[];
	common?: readonly unknown[];
}>;

const judge = (input: Input, before: Page, after: Page): readonly string[] => {
	const { site } = input;
	const blank = [...empty("old", before), ...empty("new", after)];
	if (blank.length > 0) return blank;
	if (site === verbatim) return lost(before, after);
	if (input.rows.length === 0) return ["no rows: nothing is accounted for", ...unclaimed([], before, after, site)];
	const own = parseRows(input.rows, false);
	const common = parseRows(input.common ?? [], true);
	const errors = [...own.errors, ...common.errors];
	if (errors.length > 0) return errors;
	const entries = [...common.entries, ...own.entries];
	return [
		...duplicates(entries, site),
		...entries.flatMap((entry) => rowFailures(entry, before, after, site)),
		...unclaimed(entries, before, after, site),
	];
};

/** Every reason the new page fails; empty when it passes. */
const checkPages = (input: Input): readonly string[] =>
	judge(input, readPage(input.before, input.site), readPage(input.after, input.site)).map(
		(failure) => `${input.site}: ${failure}`,
	);

type Loaded<T> = Readonly<{ ok: true; value: T } | { ok: false; error: string }>;

const load = <T>(path: string, read: (file: Bun.BunFile) => Promise<T>): Promise<Loaded<T>> =>
	read(Bun.file(path)).then(
		(value) => ({ ok: true, value }),
		(reason: unknown) => ({ ok: false, error: `cannot read ${path}: ${String(reason)}` }),
	);

const loadPage = (path: string): Promise<Loaded<string>> =>
	load(path.endsWith(".html") ? resolve(path) : resolve(path, "index.html"), (file) => file.text());

const loadRows = async (path: string): Promise<Loaded<readonly unknown[]>> => {
	const json = await load(path, (file): Promise<unknown> => file.json());
	if (!json.ok) return json;
	const list = z.array(z.unknown()).safeParse(json.value);
	return list.success ? { ok: true, value: list.data } : { ok: false, error: `${path} is not a list of rows` };
};

const none: Loaded<readonly unknown[]> = { ok: true, value: [] };

const report = (input: Input): Result => {
	const failures = checkPages(input);
	if (failures.length > 0)
		return { code: 1, lines: [...failures, `${input.site}: ${String(failures.length)} failures`] };
	const old = readPage(input.before, input.site);
	const rows = input.rows.length + (input.common?.length ?? 0);
	const counts = `${String(rows)} rows, ${String(old.blocks.length)} old text blocks, ${String(old.links.length)} old links`;
	return { code: 0, lines: [`${input.site}: ok (${counts})`] };
};

const runCheck = async (args: readonly string[], data: string): Promise<Result> => {
	const flag = args.indexOf("--site");
	const site = flag === -1 ? undefined : args.at(flag + 1);
	const paths = args.filter((_, index) => index !== flag && index !== flag + 1);
	const first = paths.at(0);
	const second = paths.at(1);
	if (site === undefined || !sites.includes(site) || paths.length !== 2 || first === undefined || second === undefined)
		return { code: 1, lines: [usage] };
	const rowFile = (name: string) => (site === verbatim ? Promise.resolve(none) : loadRows(join(data, `${name}.json`)));
	const [before, after, rows, common] = await Promise.all([
		loadPage(first),
		loadPage(second),
		rowFile(site),
		rowFile("common"),
	]);
	if (before.ok && after.ok && rows.ok && common.ok)
		return report({ site, before: before.value, after: after.value, rows: rows.value, common: common.value });
	return { code: 1, lines: [before, after, rows, common].flatMap((loaded) => (loaded.ok ? [] : [loaded.error])) };
};

export { checkPages, readPage, runCheck };

if (import.meta.main) {
	const result = await runCheck(process.argv.slice(2), join(import.meta.dirname, "site-content"));
	process.stdout.write(`${result.lines.join("\n")}\n`);
	process.exitCode = result.code;
}
