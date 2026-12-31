/**
 * May break in minor releases until Starlight reaches 1.0.
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "astro/zod";

export type DocsLink = { readonly label: string; readonly href: string };

export type DocsKitConfig = {
	/** Masthead text. */
	name: string;
	/** SVG path, relative to the docs root. */
	mark: string;
	/** package.json path, relative to the docs root; the version and licence are read from it. */
	package: string;
	/** Footer links. */
	links: readonly DocsLink[];
	analytics?: { project: string; key: string };
};

/** What `virtual:f0rbit-docs/config` exports: the paths of `DocsKitConfig` replaced by their contents. */
export type ResolvedConfig = Pick<DocsKitConfig, "name" | "links" | "analytics"> & {
	/** SVG source. */
	mark: string;
	version: string;
	/** SPDX identifier; absent when the package grants no licence by name. */
	license?: string;
};

type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

type Manifest = Pick<ResolvedConfig, "version" | "license">;

const manifest = z.object({ version: z.string(), license: z.string().optional().catch(undefined) });

// npm's two ways of saying there is no licence to name.
const unnamed = /^(?:UNLICENSED$|SEE )/;

const readText = (path: string): Promise<Result<string>> =>
	readFile(path, "utf8").then(
		(value): Result<string> => ({ ok: true, value }),
		(): Result<string> => ({ ok: false, error: `docsKit: cannot read ${path}` }),
	);

const readManifest = async (path: string): Promise<Result<Manifest>> => {
	const text = await readText(path);
	if (!text.ok) return text;
	// Parsed inside a promise so that malformed JSON rejects, and reaches the schema as undefined.
	const json: unknown = await Promise.resolve(text.value)
		.then(JSON.parse)
		.catch(() => undefined);
	const parsed = manifest.safeParse(json);
	if (!parsed.success) return { ok: false, error: `docsKit: no "version" in ${path}` };
	const { version, license } = parsed.data;
	return { ok: true, value: { version, license: license && !unnamed.test(license) ? license : undefined } };
};

export const resolveConfig = async (config: DocsKitConfig, root: string): Promise<Result<ResolvedConfig>> => {
	const [mark, found] = await Promise.all([
		readText(resolve(root, config.mark)),
		readManifest(resolve(root, config.package)),
	]);
	if (!mark.ok || !found.ok) {
		const error = [mark, found].flatMap((result) => (result.ok ? [] : [result.error])).join("\n");
		return { ok: false, error };
	}
	const { name, links, analytics } = config;
	return { ok: true, value: { name, links, analytics, mark: mark.value, ...found.value } };
};

/** A Vite plugin serving each entry of `values` as a module with that default export. */
export const virtualModules = (values: Readonly<Record<string, unknown>>) => {
	const modules = new Map(
		Object.entries(values).map(([name, value]) => [
			`virtual:f0rbit-docs/${name}`,
			`export default ${JSON.stringify(value)};`,
		]),
	);
	return {
		name: "f0rbit-docs",
		resolveId: (id: string) => (modules.has(id) ? `\0${id}` : undefined),
		load: (id: string) => (id.startsWith("\0") ? modules.get(id.slice(1)) : undefined),
	};
};
