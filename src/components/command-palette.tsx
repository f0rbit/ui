import { createEffect, flush, For, Show, createMemo, createSignal, createUniqueId } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Modal } from "./modal";
import { Kbd } from "./kbd";
import { IconArrowDown, IconArrowUp, IconCornerDownLeft, IconSearch } from "./icon";
import { rankItems, substringRank, type Ranked } from "./rank";
import { ariaBool } from "./aria";
import { nearestScrollLeft } from "./tab-list-scroll";

export type CommandPaletteCommand = {
	id: string;
	label: string;
	group?: string;
	/** Secondary line under the label, in muted small text. */
	description?: string;
	/** Right-aligned hint, rendered in a .command-palette-hint span. */
	shortcut?: JSX.Element;
	keywords?: string;
	disabled?: boolean;
};

export type CommandPaletteOrder = "group" | "ranked";

/** One extra row built from the typed text, such as "Search the docs for …". */
export type CommandPaletteQueryAction = {
	/**
	 * The row for this query, or null for none. Called while rendering, so it must be pure.
	 * Its `id` must not match a command's.
	 */
	command: (query: string) => Omit<CommandPaletteCommand, "group" | "keywords"> | null;
	/** Runs instead of `onRun` when this row is chosen, after the palette has closed. */
	onRun: (query: string) => void;
};

export type CommandPaletteProps = {
	open: boolean;
	onClose: () => void;
	commands: readonly CommandPaletteCommand[];
	onRun: (command: CommandPaletteCommand) => void;
	/**
	 * Scores each command for the current query: lower is better, null hides
	 * the command — a non-finite score (NaN, ±Infinity) also hides. The default
	 * is a case-insensitive substring match over label + keywords, or over
	 * description on its own → 0 | null; an empty query scores every command 0.
	 */
	rank?: (query: string, command: CommandPaletteCommand) => number | null;
	/**
	 * Layout of the results. "group" (default) buckets commands per group,
	 * buckets ordered by their best score (ties by first appearance, with the
	 * ungrouped bucket first on ties). "ranked" is one flat score-ordered list
	 * that re-emits a group header for every run of same-group commands.
	 */
	order?: CommandPaletteOrder;
	placeholder?: string;
	emptyState?: JSX.Element;
	/** Accessible name of the palette (dialog and listbox). */
	label?: string;
	/** Adds a last row that acts on the typed text. `rank` never sees it. */
	queryAction?: CommandPaletteQueryAction;
};

const nameRank = substringRank((command: CommandPaletteCommand) => `${command.label} ${command.keywords ?? ""}`);
const descriptionRank = substringRank((command: CommandPaletteCommand) => command.description ?? "");
// Ranked apart, so a query never matches across the join into the description.
const defaultRank = (query: string, command: CommandPaletteCommand) =>
	nameRank(query, command) ?? descriptionRank(query, command);

type ScoredCommand = Ranked<CommandPaletteCommand>;

type PaletteGroup = { name: string; id: string };

type PaletteSection = { kind: "ungrouped" } | { kind: "group"; group: PaletteGroup };

type PaletteRun = { group: PaletteGroup | undefined; id: string; commands: CommandPaletteCommand[] };

/**
 * Scrolls the list, never the page, just far enough to show the row. The first enabled
 * row also brings back what is above it: the whole head of the list, or at least its
 * group header, whichever fits.
 */
const revealRow = (list: HTMLElement, row: HTMLElement, first: boolean) => {
	const origin = list.getBoundingClientRect().top + list.clientTop - list.scrollTop;
	const topOf = (el: Element) => el.getBoundingClientRect().top - origin;
	const rowTop = topOf(row);
	const end = rowTop + row.getBoundingClientRect().height;
	const group = row.closest('[role="group"]');
	const tops = first ? [0, group === null ? rowTop : topOf(group)] : [];
	const start = tops.find((top) => end - top <= list.clientHeight) ?? rowTop;
	// The tablist helper is one-dimensional, so it serves this axis too.
	list.scrollTop = nearestScrollLeft({
		start,
		size: end - start,
		scroll_left: list.scrollTop,
		viewport: list.clientHeight,
	});
};

type CommandOptionProps = {
	command: CommandPaletteCommand;
	baseId: string;
	selected: boolean;
	onHighlight: () => void;
	onRun: () => void;
};

function CommandOption(props: CommandOptionProps) {
	const hasShortcut = props.command.shortcut !== undefined && props.command.shortcut !== null;
	// Ids of their own: a command id may hold spaces, which would split an IDREF list.
	const ids = props.command.description
		? { label: createUniqueId(), description: createUniqueId(), hint: hasShortcut ? createUniqueId() : undefined }
		: undefined;
	// The name is the label alone, so the shortcut is announced as part of the description.
	const describedBy = ids && [ids.description, ids.hint].filter(Boolean).join(" ");

	return (
		<div
			role="option"
			id={`${props.baseId}-${props.command.id}`}
			class="command-palette-option"
			aria-selected={ariaBool(props.selected)}
			aria-disabled={props.command.disabled ? "true" : undefined}
			aria-labelledby={ids?.label}
			aria-describedby={describedBy}
			onPointerMove={() => {
				if (!props.command.disabled) props.onHighlight();
			}}
			onClick={() => {
				if (!props.command.disabled) props.onRun();
			}}
		>
			<Show when={ids} fallback={props.command.label}>
				{(own) => (
					<span class="command-palette-text">
						<span class="command-palette-label" id={own().label}>
							{props.command.label}
						</span>
						<span class="command-palette-description" id={own().description}>
							{props.command.description}
						</span>
					</span>
				)}
			</Show>
			<Show when={hasShortcut}>
				<span class="command-palette-hint" id={ids?.hint}>
					{props.command.shortcut}
				</span>
			</Show>
		</div>
	);
}

// Makes one child of several: two dynamic children of an element leave comment nodes
// behind, which the listbox did not have in 1.4.2.
const Joined = (props: { children: JSX.Element }) => props.children;

/**
 * A command palette over a Modal: a combobox input ranks a list of commands
 * (lower score first) and lays the matches out grouped by their best match, or
 * as one flat ranked list. The highlight follows the arrow keys (wrapping,
 * skipping disabled) and the pointer; Enter or a click runs the command and
 * closes. Escape and the focus trap belong to the Modal.
 */
export function CommandPalette(props: CommandPaletteProps) {
	const baseId = createUniqueId();
	const listId = `${baseId}-list`;
	const order = () => props.order ?? "group";

	const placeholder = () => props.placeholder ?? "Type a command…";
	const label = () => props.label ?? "Command palette";

	// The query is the palette's own state: the writable derived re-derives on every
	// open transition (even after a manual write), so reopening always starts from an
	// empty query — the 1.x reset-on-open effect, with no effect left.
	const [query, setQuery] = createSignal(() => (props.open, ""));

	// The highlight points at the first enabled match whenever the query, the
	// commands, the rank, the order or the open state change: the writable derived
	// re-derives on any of those (even after an arrow-key write) — no reset effect.
	// Declared before its readers below.
	const resetKeys = () => [props.open, query(), props.commands, props.rank, props.order] as const;
	const [highlightIndex, setHighlightIndex] = createSignal(() => (resetKeys(), 0));

	// One scoring pass: drop hidden commands (null or non-finite score), then
	// order by score, stable on input order.
	const matches = createMemo<ScoredCommand[]>(() => rankItems(props.commands, query(), props.rank ?? defaultRank));

	// Group objects are stable per name, so their rows (and the shortcut JSX inside
	// them) survive refiltering. The registry outlives a group's disappearance;
	// every group with a current match is re-listed on every computation.
	const groupRegistry = new Map<string, PaletteGroup>();
	const groupFor = (name: string): PaletteGroup => {
		let group = groupRegistry.get(name);
		if (group === undefined) {
			group = { name, id: `${baseId}-group-${String(groupRegistry.size)}` };
			groupRegistry.set(name, group);
		}
		return group;
	};

	const commandsByGroup = createMemo(() => {
		const map = new Map<string, CommandPaletteCommand[]>();
		for (const entry of matches()) {
			const name = entry.item.group;
			if (name === undefined) continue;
			const list = map.get(name);
			if (list === undefined) map.set(name, [entry.item]);
			else list.push(entry.item);
		}
		return map;
	});
	const ungroupedCommands = createMemo(() =>
		matches()
			.filter((entry) => entry.item.group === undefined)
			.map((entry) => entry.item),
	);

	// The "group" layout: one section per bucket, ordered by its best score —
	// ties by first appearance, with the ungrouped bucket first on ties. Section
	// objects are stable, so group chrome survives refiltering.
	const ungroupedSection: PaletteSection = { kind: "ungrouped" };
	const sectionRegistry = new Map<string, PaletteSection>();
	const sections = createMemo<PaletteSection[]>(() => {
		const stats = new Map<string | undefined, { best: number; first: number }>();
		for (const entry of matches()) {
			const stat = stats.get(entry.item.group);
			if (stat === undefined) stats.set(entry.item.group, { best: entry.score, first: entry.index });
			else {
				stat.best = Math.min(stat.best, entry.score);
				stat.first = Math.min(stat.first, entry.index);
			}
		}
		return [...stats]
			.toSorted(([a_name, a_stat], [b_name, b_stat]) => {
				if (a_stat.best !== b_stat.best) return a_stat.best - b_stat.best;
				if (a_name === undefined) return -1;
				if (b_name === undefined) return 1;
				return a_stat.first - b_stat.first;
			})
			.map(([name]) => {
				if (name === undefined) return ungroupedSection;
				let section = sectionRegistry.get(name);
				if (section === undefined) {
					section = { kind: "group", group: groupFor(name) };
					sectionRegistry.set(name, section);
				}
				return section;
			});
	});

	// The "ranked" layout: one run per streak of same-group commands in score
	// order; ungrouped commands form header-less runs.
	const runs = createMemo<PaletteRun[]>(() => {
		const result: PaletteRun[] = [];
		for (const entry of matches()) {
			const name = entry.item.group;
			const last = result.at(-1);
			if (last !== undefined && last.group?.name === name) {
				last.commands.push(entry.item);
				continue;
			}
			result.push({
				group: name === undefined ? undefined : groupFor(name),
				id: `${baseId}-run-${String(result.length)}`,
				commands: [entry.item],
			});
		}
		return result;
	});

	// Built only while open: `command` may create JSX, which a closed palette must not do
	// while hydrating.
	const action = createMemo<CommandPaletteCommand | null>(() =>
		props.open ? (props.queryAction?.command(query()) ?? null) : null,
	);

	const ranked = () => {
		if (order() === "ranked") {
			return runs().flatMap((run) => run.commands);
		}
		return sections().flatMap((section) =>
			section.kind === "ungrouped" ? ungroupedCommands() : (commandsByGroup().get(section.group.name) ?? []),
		);
	};

	// The highlight, the arrows and the pointer all follow the rendered order.
	const rendered = createMemo(() => {
		const last = action();
		return last === null ? ranked() : [...ranked(), last];
	});
	const enabledMatches = createMemo(() => rendered().filter((command) => !command.disabled));

	const highlighted = createMemo(() => enabledMatches().at(highlightIndex()));
	const highlightedId = () => {
		const command = highlighted();
		return command === undefined ? undefined : `${baseId}-${command.id}`;
	};

	let list_ref: HTMLDivElement | undefined;

	// Only the keyboard scrolls: following the pointer would move rows from under it.
	// The highlight changes no geometry, so the row can be measured straight away.
	const moveHighlight = (direction: 1 | -1) => {
		const count = enabledMatches().length;
		if (count === 0) return;
		const index = setHighlightIndex((current) => (current + direction + count) % count);
		const command = enabledMatches().at(index);
		const row = command && document.getElementById(`${baseId}-${command.id}`);
		if (list_ref && row) revealRow(list_ref, row, index === 0);
	};

	// Whatever sends the highlight back to the first row takes the list with it. The
	// apply step runs once the rows are in the DOM.
	createEffect(resetKeys, () => {
		const row = list_ref?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]');
		if (!list_ref) return;
		if (row) revealRow(list_ref, row, true);
		else list_ref.scrollTop = 0;
	});

	const runCommand = (command: CommandPaletteCommand) => {
		props.onRun(command);
		props.onClose();
	};

	// Closed and flushed first, so focus is back on the opener before the handler runs:
	// a dialog it opens then keeps its focus and text. The query is read before closing
	// resets it.
	const runQuery = () => {
		const chosen = props.queryAction;
		const typed = query();
		props.onClose();
		flush();
		chosen?.onRun(typed);
	};

	const handleKeyDown = (e: KeyboardEvent) => {
		if (e.key === "ArrowDown") {
			e.preventDefault();
			moveHighlight(1);
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			moveHighlight(-1);
		} else if (e.key === "Enter") {
			const command = highlighted();
			if (command === undefined) return;
			// Closing returns focus to the opener during this keydown; without this, the same
			// Enter would also press it and reopen the palette.
			e.preventDefault();
			if (command === action()) runQuery();
			else runCommand(command);
		}
	};

	const highlightCommand = (command: CommandPaletteCommand) => {
		const index = enabledMatches().indexOf(command);
		if (index !== -1) setHighlightIndex(index);
	};

	// For's children run once per item (section objects are stable), so row
	// lists are passed as accessors: For's `each` getter re-reads the memo and
	// re-diffs by command object, keeping rows (and their shortcut JSX) alive
	// across refiltering.
	const options = (commands: () => readonly CommandPaletteCommand[]) => (
		<For each={commands()}>
			{(command) => (
				<CommandOption
					command={command}
					baseId={baseId}
					selected={highlighted() === command}
					onHighlight={() => {
						highlightCommand(command);
					}}
					onRun={() => {
						runCommand(command);
					}}
				/>
			)}
		</For>
	);

	const groupBlock = (group: PaletteGroup, header_id: string, commands: () => readonly CommandPaletteCommand[]) => (
		<div role="group" aria-labelledby={header_id}>
			<div class="group-label command-palette-group-label" id={header_id} role="presentation">
				{group.name}
			</div>
			{options(commands)}
		</div>
	);

	return (
		<Modal open={props.open} onClose={props.onClose} class="command-palette" aria-label={label()}>
			<div class="command-palette-search">
				<IconSearch />
				<input
					type="text"
					class="command-palette-input"
					role="combobox"
					aria-expanded="true"
					aria-controls={listId}
					aria-autocomplete="list"
					aria-activedescendant={highlightedId()}
					placeholder={placeholder()}
					value={query()}
					onInput={(e) => {
						setQuery(e.currentTarget.value);
					}}
					onKeyDown={handleKeyDown}
				/>
			</div>
			<div ref={(el) => (list_ref = el)} class="command-palette-list" role="listbox" id={listId} aria-label={label()}>
				<Joined>
					<Show
						when={matches().length > 0}
						fallback={
							<div class="command-palette-empty" role="presentation">
								{props.emptyState ?? "No matches"}
							</div>
						}
					>
						<Show
							when={order() === "group"}
							fallback={
								<For each={runs()}>
									{(run) =>
										run.group === undefined
											? options(() => run.commands)
											: groupBlock(run.group, run.id, () => run.commands)
									}
								</For>
							}
						>
							<For each={sections()}>
								{(section) =>
									section.kind === "ungrouped"
										? options(ungroupedCommands)
										: groupBlock(section.group, section.group.id, () => commandsByGroup().get(section.group.name) ?? [])
								}
							</For>
						</Show>
					</Show>
					<Show when={action()} keyed>
						{(command) => (
							<CommandOption
								command={command}
								baseId={baseId}
								selected={highlighted() === command}
								onHighlight={() => {
									highlightCommand(command);
								}}
								onRun={runQuery}
							/>
						)}
					</Show>
				</Joined>
			</div>
			<div class="command-palette-footer">
				<span>
					<Kbd>
						<IconArrowUp size="1em" label="Up" />
					</Kbd>
					<Kbd>
						<IconArrowDown size="1em" label="Down" />
					</Kbd>{" "}
					navigate
				</span>
				<span>
					<Kbd>
						<IconCornerDownLeft size="1em" label="Enter" />
					</Kbd>{" "}
					run
				</span>
				<span>
					<Kbd>esc</Kbd> close
				</span>
			</div>
		</Modal>
	);
}
