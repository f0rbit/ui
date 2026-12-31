/**
 * `@f0rbit/ui/starlight/api-table`. May break in minor releases until Starlight reaches 1.0.
 */
import { Badge, Button, DataTable, Empty, Input, Select, type DataTableColumn } from "@f0rbit/ui";
import type { JSX } from "@solidjs/web";
import { For, Show, createMemo, createSignal, flush, onSettled } from "solid-js";
import type { ApiEntry } from "./api-types";

export type { ApiEntry, ApiKind } from "./api-types";

/** An entry as a table holds it, or as the page filter reads it back from a table's server HTML. */
type Listed = { name: string; kind: string; signature?: string; description: string };
type Filter = { query: string; kind: string };
type PageFilter = Filter & { group: string };
type Group = { name: string; table: Element; entries: readonly Listed[] };

// `ApiFilter` and every grouped `ApiTable` are separate islands of this one module, so they share
// these. Only browser events write them: the server renders every page from the empty filter.
const [pageQuery, setPageQuery] = createSignal("");
const [pageKind, setPageKind] = createSignal("");
const [pageGroup, setPageGroup] = createSignal("");

const pageFilter = (): PageFilter => ({ query: pageQuery(), kind: pageKind(), group: pageGroup() });

const matching = <T extends Listed>(entries: readonly T[], filter: Filter): T[] => {
	const needle = filter.query.trim().toLowerCase();
	return entries.filter(
		(entry) =>
			(filter.kind === "" || entry.kind === filter.kind) &&
			[entry.name, entry.kind, entry.signature ?? "", entry.description].some((text) =>
				text.toLowerCase().includes(needle),
			),
	);
};

const inGroup = <T extends Listed>(entries: readonly T[], group: string, filter: PageFilter): T[] =>
	filter.group === "" || filter.group === group ? matching(entries, filter) : [];

const sameEntries = <T,>(a: readonly T[], b: readonly T[]) =>
	a.length === b.length && a.every((entry, index) => entry === b[index]);

const kindsOf = (entries: readonly Listed[]) => [...new Set(entries.map((entry) => entry.kind))].toSorted();

const tally = (shown: number, total: number) =>
	`${String(shown)} of ${String(total)} ${total === 1 ? "export" : "exports"}`;

const textOf = (row: Element, selector: string) => row.querySelector(selector)?.textContent ?? "";

const readRow = (row: Element): Listed => ({
	name: textOf(row, ".docs-api-name"),
	kind: textOf(row, ".docs-api-kind"),
	// A missing signature is drawn as a dash, which must not match a search.
	signature: textOf(row, ".docs-api-signature:not([aria-hidden])"),
	description: textOf(row, ".docs-api-description"),
});

// Read from the server HTML rather than registered by the tables, so that a table which has not
// hydrated yet (`client:visible`) is still counted.
const readGroups = (): Group[] =>
	[...document.querySelectorAll("[data-api-group]")].map((table) => ({
		name: table.getAttribute("data-api-group") ?? "",
		table,
		entries: [...table.querySelectorAll("tbody tr:has(.docs-api-name)")].map(readRow),
	}));

const resetPageFilter = () => {
	setPageQuery("");
	setPageKind("");
	setPageGroup("");
};

const levelOf = (node: Element) => (/^H[2-6]$/.test(node.tagName) ? Number(node.tagName.slice(1)) : undefined);

// Compared as URLs, so that a percent-encoded hash needs no decoding.
const headingOf = (hash: string) =>
	[...document.querySelectorAll(":is(h2, h3, h4, h5, h6)[id]")].find(
		(heading) => new URL(`#${heading.id}`, window.location.href).hash === hash,
	);

/** The group tables between a heading and the next one of its level or higher. */
const tablesUnder = (heading: Element): Element[] => {
	const nodes = [...document.querySelectorAll("h2, h3, h4, h5, h6, [data-api-group]")];
	const rest = nodes.slice(nodes.indexOf(heading) + 1);
	const depth = levelOf(heading) ?? 0;
	const end = rest.findIndex((node) => (levelOf(node) ?? Infinity) <= depth);
	return rest.slice(0, end === -1 ? rest.length : end).filter((node) => levelOf(node) === undefined);
};

/** Whether the page filter leaves no row under the heading that would otherwise have some. */
const filteredAway = (heading: Element, groups: readonly Group[]) => {
	const tables = tablesUnder(heading);
	const under = groups.filter((group) => tables.includes(group.table));
	const filter = pageFilter();
	return (
		under.some((group) => group.entries.length > 0) &&
		under.every((group) => inGroup(group.entries, group.name, filter).length === 0)
	);
};

/** Clears the page filter if it hides the group at `hash`, and returns that group's heading. */
const reveal = (hash: string, groups: readonly Group[]) => {
	const heading = headingOf(hash);
	if (!heading || !filteredAway(heading, groups)) return undefined;
	resetPageFilter();
	// The rows must be back before anything scrolls to the heading.
	flush();
	return heading;
};

/** The hash of a click that is about to move within this page. */
const followedHash = (event: MouseEvent): string | undefined => {
	const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
	if (event.defaultPrevented || event.button !== 0 || modified || !(event.target instanceof Element)) return undefined;
	const link = event.target.closest<HTMLAnchorElement>("a[href]");
	if (!link || link.target === "_blank" || link.hasAttribute("download")) return undefined;
	const url = new URL(link.href);
	const here = window.location;
	const same = url.origin === here.origin && url.pathname === here.pathname && url.search === here.search;
	return same && url.hash !== "" ? url.hash : undefined;
};

// The empty `label`s drop the per-value captions when rows stack into cards.
const columns: DataTableColumn<ApiEntry>[] = [
	{
		key: "name",
		header: "Name",
		label: "",
		width: "44%",
		sortable: true,
		render: (entry) => (
			<div class="stack stack-sm">
				<strong class="docs-api-name font-mono text-xs text-primary">{entry.name}</strong>
				<code
					class="docs-api-signature font-mono text-xs text-subtle"
					aria-hidden={entry.signature === undefined ? "true" : undefined}
				>
					{entry.signature ?? "—"}
				</code>
			</div>
		),
	},
	{
		key: "kind",
		header: "Kind",
		label: "",
		width: "18%",
		sortable: true,
		render: (entry) => <Badge class="docs-api-kind">{entry.kind}</Badge>,
	},
	{
		key: "description",
		header: "Description",
		label: "",
		sortable: true,
		render: (entry) => <span class="docs-api-description">{entry.description}</span>,
	},
];

function Listing(props: { label: string; rows: ApiEntry[]; empty: JSX.Element }) {
	return (
		<DataTable
			label={props.label}
			columns={columns}
			rows={props.rows}
			rowKey={(entry) => entry.name}
			defaultSort={{ key: "name", direction: "ascending" }}
			empty={props.empty}
		/>
	);
}

function Fields(props: {
	query: string;
	kind: string;
	kinds: readonly string[];
	count: string;
	disabled?: boolean;
	onQuery: (query: string) => void;
	onKind: (kind: string) => void;
	onClear: () => void;
	inputRef: (input: HTMLInputElement) => void;
	/** Controls between the text box and the kind. */
	children?: JSX.Element;
}) {
	return (
		<>
			<div class="docs-api-filters cluster">
				<Input
					ref={(el: HTMLInputElement) => {
						props.inputRef(el);
					}}
					type="search"
					// A restored value would disagree with the filter, which starts empty on every load.
					autocomplete="off"
					aria-label="Filter exports"
					placeholder="Filter exports…"
					disabled={props.disabled}
					value={props.query}
					onInput={(event) => {
						props.onQuery(event.currentTarget.value);
					}}
				/>
				{props.children}
				<Select
					aria-label="Kind"
					autocomplete="off"
					disabled={props.disabled}
					value={props.kind}
					onChange={(event) => {
						props.onKind(event.currentTarget.value);
					}}
				>
					<option value="">All kinds</option>
					<For each={props.kinds}>{(name) => <option value={name}>{name}</option>}</For>
				</Select>
				<Button
					variant="ghost"
					size="sm"
					disabled={props.disabled}
					onClick={() => {
						props.onClear();
					}}
				>
					Clear
				</Button>
			</div>
			<p class="docs-api-count text-xs text-subtle" role="status">
				{props.count}
			</p>
		</>
	);
}

function NoMatches(props: { onClear: () => void }) {
	return (
		<Empty size="sm" description="No matching exports. Try another name or clear the filters.">
			<Button
				variant="secondary"
				size="sm"
				onClick={() => {
					props.onClear();
				}}
			>
				Clear filters
			</Button>
		</Empty>
	);
}

/** A table with its own filter. */
function OwnTable(props: { entries: readonly ApiEntry[] }) {
	const [query, setQuery] = createSignal("");
	const [kind, setKind] = createSignal("");
	let input_ref: HTMLInputElement | undefined;

	const kinds = createMemo(() => kindsOf(props.entries));
	const rows = createMemo(() => matching(props.entries, { query: query(), kind: kind() }));
	const clear = () => {
		setQuery("");
		setKind("");
		input_ref?.focus();
	};

	return (
		<div class="docs-api not-content stack stack-sm">
			<Show when={props.entries.length > 0} fallback={<Empty size="sm" description="No exports." />}>
				<div class="docs-api-controls" data-pagefind-ignore>
					<div class="stack stack-sm">
						<Fields
							query={query()}
							kind={kind()}
							kinds={kinds()}
							count={tally(rows().length, props.entries.length)}
							onQuery={setQuery}
							onKind={setKind}
							onClear={clear}
							inputRef={(input) => (input_ref = input)}
						/>
					</div>
				</div>
				<Listing label="Exports" rows={rows()} empty={<NoMatches onClear={clear} />} />
			</Show>
		</div>
	);
}

/** A table that follows the page's `ApiFilter`. */
function GroupedTable(props: { entries: readonly ApiEntry[]; group: string }) {
	// The first render must match the server's, however late this island hydrates.
	const [live, setLive] = createSignal(false);
	onSettled(() => {
		setLive(true);
	});
	// `DataTable` redraws every row for a new array, even of the same entries. Redrawing as this island
	// hydrates moves a WebKit page that has been scrolled to the table.
	const rows = createMemo(() => (live() ? inGroup(props.entries, props.group, pageFilter()) : [...props.entries]), {
		equals: sameEntries,
	});

	return (
		<div class="docs-api not-content" data-api-group={props.group}>
			<Listing
				label={`${props.group} exports`}
				rows={rows()}
				empty={props.entries.length > 0 ? "No matching exports." : "No exports."}
			/>
		</div>
	);
}

/** One filter for every `ApiTable` on the page that has a `group`. Place it once, above them. */
export function ApiFilter() {
	const [groups, setGroups] = createSignal<readonly Group[]>([]);
	let input_ref: HTMLInputElement | undefined;

	onSettled(() => {
		const read = () => {
			setGroups(readGroups());
		};
		// The tables below may not be parsed yet.
		if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", read, { once: true });
		else read();

		// Before the browser follows the link, so that it scrolls to where the heading ends up.
		const onClick = (event: MouseEvent) => {
			const hash = followedHash(event);
			if (hash !== undefined) reveal(hash, groups());
		};
		// Back, forward and scripted moves have already scrolled by now.
		const onHashChange = () => {
			reveal(window.location.hash, groups())?.scrollIntoView();
		};
		document.addEventListener("click", onClick);
		window.addEventListener("hashchange", onHashChange);
		return () => {
			document.removeEventListener("click", onClick);
			window.removeEventListener("hashchange", onHashChange);
		};
	});

	// Disabled until the tables are read, so that no table is filtered before it has been.
	const ready = () => groups().length > 0;
	const names = createMemo(() => [...new Set(groups().map((group) => group.name))]);
	const entries = createMemo(() => groups().flatMap((group) => group.entries));
	const kinds = createMemo(() => kindsOf(entries()));
	const shown = createMemo(() => {
		const filter = pageFilter();
		return groups().flatMap((group) => inGroup(group.entries, group.name, filter)).length;
	});
	const clear = () => {
		resetPageFilter();
		input_ref?.focus();
	};

	return (
		<div class="docs-api-controls not-content" data-pagefind-ignore>
			<div class="stack stack-sm">
				<Fields
					query={pageQuery()}
					kind={pageKind()}
					kinds={kinds()}
					count={ready() ? tally(shown(), entries().length) : ""}
					disabled={!ready()}
					onQuery={setPageQuery}
					onKind={setPageKind}
					onClear={clear}
					inputRef={(input) => (input_ref = input)}
				>
					<Select
						aria-label="Subpath"
						autocomplete="off"
						disabled={!ready()}
						value={pageGroup()}
						onChange={(event) => {
							setPageGroup(event.currentTarget.value);
						}}
					>
						<option value="">All subpaths</option>
						<For each={names()}>{(name) => <option value={name}>{name}</option>}</For>
					</Select>
				</Fields>
				<Show when={ready() && shown() === 0}>
					<NoMatches onClear={clear} />
				</Show>
			</div>
		</div>
	);
}

export default function ApiTable(props: { entries: readonly ApiEntry[]; group?: string }) {
	return (
		<Show when={props.group !== undefined} fallback={<OwnTable entries={props.entries} />}>
			<GroupedTable entries={props.entries} group={props.group ?? ""} />
		</Show>
	);
}
