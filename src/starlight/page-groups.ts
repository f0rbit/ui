import type { StarlightUserConfig } from "@astrojs/starlight/types";

export type Sidebar = NonNullable<StarlightUserConfig["sidebar"]>;

/** One row of `/docs-kit/pages.json`. `path` has no base and no leading slash. */
export type PageEntry = { title: string; path: string; group?: string; description?: string };

export type GroupablePage = {
	/** Starlight's route id; `""` for the root index. */
	id: string;
	/** File path inside the docs collection, without extension. */
	file: string;
	order?: number;
	hidden?: boolean;
};

const collator = new Intl.Collator("en", { numeric: true });

const slugOf = (value: string) => {
	const slug = value.replace(/[?#].*$/, "").replace(/^\/+|\/+$/g, "");
	return slug === "index" ? "" : slug;
};

const withId = <T extends GroupablePage>(pages: readonly T[], id: string) => pages.filter((page) => page.id === id);

const inDirectory = <T extends GroupablePage>(pages: readonly T[], directory: string): readonly T[] =>
	pages
		.filter((page) => !page.hidden)
		.filter((page) => directory === "" || page.file === directory || page.file.startsWith(`${directory}/`))
		.toSorted((a, b) => (a.order ?? Number.MAX_VALUE) - (b.order ?? Number.MAX_VALUE) || collator.compare(a.id, b.id));

const pagesOf = <T extends GroupablePage>(item: Sidebar[number], pages: readonly T[]): readonly T[] => {
	if (typeof item === "string") return withId(pages, slugOf(item));
	if ("items" in item) return item.items.flatMap((child) => pagesOf(child, pages));
	if ("autogenerate" in item) return inDirectory(pages, slugOf(item.autogenerate.directory));
	if ("slug" in item) return withId(pages, slugOf(item.slug));
	return withId(pages, slugOf(item.link));
};

type Section<T> = { label: string; pages: readonly T[] };

// With no `sidebar` config, Starlight makes one group per top-level folder.
const folderSections = <T extends GroupablePage>(pages: readonly T[]): readonly Section<T>[] =>
	[...new Set(pages.flatMap((page) => (page.file.includes("/") ? [page.file.split("/", 1).join("")] : [])))]
		.toSorted((a, b) => collator.compare(a, b))
		.map((folder) => ({ label: folder, pages: inDirectory(pages, folder) }));

const configSections = <T extends GroupablePage>(sidebar: Sidebar, pages: readonly T[]): readonly Section<T>[] =>
	sidebar.flatMap((item) =>
		typeof item !== "string" && "items" in item ? [{ label: item.label, pages: pagesOf(item, pages) }] : [],
	);

/**
 * Labels each page with its top-level sidebar section, in sidebar order. A page listed twice keeps
 * the first. Pages outside every section follow, without a `group`.
 */
export const groupPages = <T extends GroupablePage>(
	sidebar: Sidebar,
	pages: readonly T[],
): readonly (T & { group?: string })[] => {
	const sections = sidebar.length === 0 ? folderSections(pages) : configSections(sidebar, pages);
	const labelled = sections.flatMap((section) => section.pages.map((page) => [page, section.label] as const));
	// A Map keeps the last value per key, so reversing makes the first section win.
	const labels = new Map(labelled.toReversed());
	const placed = [...new Set(labelled.map(([page]) => page))];
	return [
		...placed.map((page) => ({ ...page, group: labels.get(page) })),
		...pages.filter((page) => !labels.has(page)),
	];
};
