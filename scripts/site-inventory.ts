/**
 * `bun scripts/site-inventory.ts <before> <after>`: lists every page, and every `id` inside `main`,
 * that the first build has and the second lacks. Exits 1 if anything was lost.
 */
import { join, resolve } from "node:path";

type Inventory = ReadonlyMap<string, ReadonlySet<string>>;

const idsIn = (html: string): ReadonlySet<string> => {
	const ids = new Set<string>();
	new HTMLRewriter()
		.on("main [id]", {
			element: (element) => {
				ids.add(element.getAttribute("id") ?? "");
			},
		})
		.transform(html);
	return ids;
};

const inventory = async (dist: string): Promise<Inventory> => {
	const files = [...new Bun.Glob("**/*.html").scanSync({ cwd: dist })].toSorted();
	const entries = files.map(async (file) => [file, idsIn(await Bun.file(join(dist, file)).text())] as const);
	return new Map(await Promise.all(entries));
};

const lost = (before: Inventory, after: Inventory): string[] =>
	[...before].flatMap(([page, ids]) => {
		const kept = after.get(page);
		if (!kept) return [page];
		return [...ids].filter((id) => !kept.has(id)).map((id) => `${page}#${id}`);
	});

const log = (line: string) => process.stdout.write(`${line}\n`);

const main = async (args: readonly string[]): Promise<number> => {
	const first = args.at(0);
	const second = args.at(1);
	if (first === undefined || second === undefined) {
		log("usage: site-inventory.ts <before-dist> <after-dist>");
		return 1;
	}
	const [before, after] = await Promise.all([inventory(resolve(first)), inventory(resolve(second))]);
	// An empty or mistyped baseline would otherwise report that nothing was lost.
	if (before.size === 0) {
		log(`no pages in ${first}`);
		return 1;
	}
	const missing = lost(before, after);
	missing.forEach(log);
	log(`${String(missing.length)} lost (${String(before.size)} pages compared)`);
	return missing.length === 0 ? 0 : 1;
};

process.exitCode = await main(process.argv.slice(2));
