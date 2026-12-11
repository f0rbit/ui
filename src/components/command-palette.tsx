import { type JSX, Show, For, createEffect, createMemo, createSignal, createUniqueId, on } from "solid-js";
import { Modal } from "./modal";
import { Kbd } from "./kbd";
import { IconSearch } from "./icon";

export type CommandPaletteCommand = {
	id: string;
	label: string;
	group?: string;
	/** Right-aligned hint, rendered in a .command-palette-hint span. */
	shortcut?: JSX.Element;
	keywords?: string;
	disabled?: boolean;
};

export type CommandPaletteOrder = "group" | "ranked";

export type CommandPaletteProps = {
	open: boolean;
	onClose: () => void;
	commands: readonly CommandPaletteCommand[];
	onRun: (command: CommandPaletteCommand) => void;
	/**
	 * Scores each command for the current query: lower is better, null hides
	 * the command — a non-finite score (NaN, ±Infinity) also hides. The default
	 * is a case-insensitive substring match over label + keywords → 0 | null;
	 * an empty query scores every command 0.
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
};

const defaultRank = (query: string, command: CommandPaletteCommand): number | null => {
	if (query === "") return 0;
	const haystack = `${command.label} ${command.keywords ?? ""}`.toLowerCase();
	return haystack.includes(query.toLowerCase()) ? 0 : null;
};

type ScoredCommand = { command: CommandPaletteCommand; index: number; score: number };

type PaletteGroup = { name: string; id: string };

type PaletteSection = { kind: "ungrouped" } | { kind: "group"; group: PaletteGroup };

type PaletteRun = { group: PaletteGroup | undefined; id: string; commands: CommandPaletteCommand[] };

type CommandOptionProps = {
	command: CommandPaletteCommand;
	baseId: string;
	selected: boolean;
	onHighlight: () => void;
	onRun: () => void;
};

function CommandOption(props: CommandOptionProps) {
	const hasShortcut = props.command.shortcut !== undefined && props.command.shortcut !== null;

	return (
		<div
			role="option"
			id={`${props.baseId}-${props.command.id}`}
			class="command-palette-option"
			aria-selected={props.selected}
			aria-disabled={props.command.disabled || undefined}
			onPointerMove={() => {
				if (!props.command.disabled) props.onHighlight();
			}}
			onClick={() => {
				if (!props.command.disabled) props.onRun();
			}}
		>
			{props.command.label}
			<Show when={hasShortcut}>
				<span class="command-palette-hint">{props.command.shortcut}</span>
			</Show>
		</div>
	);
}

/**
 * A command palette over a Modal: a combobox input ranks a list of commands
 * (lower score first) and lays the matches out grouped by their best match, or
 * as one flat ranked list. The highlight follows the arrow keys (wrapping,
 * skipping disabled) and the pointer; Enter or a click runs the command and
 * closes. Escape and the focus trap belong to the Modal.
 */
export function CommandPalette(props: CommandPaletteProps) {
	const [query, setQuery] = createSignal("");
	const [highlightIndex, setHighlightIndex] = createSignal(0);
	const baseId = createUniqueId();
	const listId = `${baseId}-list`;
	const order = () => props.order ?? "group";

	const placeholder = () => props.placeholder ?? "Type a command…";
	const label = () => props.label ?? "Command palette";

	// The query is the palette's own state, so it is reset every time it opens.
	createEffect(
		on(
			() => props.open,
			(open) => {
				if (open) setQuery("");
			},
		),
	);

	// One scoring pass: drop hidden commands (null or non-finite score), then
	// order by score, stable on input order.
	const matches = createMemo<ScoredCommand[]>(() => {
		const rank = props.rank ?? defaultRank;
		const currentQuery = query();
		const scored = props.commands.map((command, index) => {
			const raw = rank(currentQuery, command);
			return raw === null || !Number.isFinite(raw) ? null : { command, index, score: raw };
		});
		return scored
			.filter((entry): entry is ScoredCommand => entry !== null)
			.toSorted((a, b) => a.score - b.score || a.index - b.index);
	});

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
			const name = entry.command.group;
			if (name === undefined) continue;
			const list = map.get(name);
			if (list === undefined) map.set(name, [entry.command]);
			else list.push(entry.command);
		}
		return map;
	});
	const ungroupedCommands = createMemo(() =>
		matches()
			.filter((entry) => entry.command.group === undefined)
			.map((entry) => entry.command),
	);

	// The "group" layout: one section per bucket, ordered by its best score —
	// ties by first appearance, with the ungrouped bucket first on ties. Section
	// objects are stable, so group chrome survives refiltering.
	const ungroupedSection: PaletteSection = { kind: "ungrouped" };
	const sectionRegistry = new Map<string, PaletteSection>();
	const sections = createMemo<PaletteSection[]>(() => {
		const stats = new Map<string | undefined, { best: number; first: number }>();
		for (const entry of matches()) {
			const stat = stats.get(entry.command.group);
			if (stat === undefined) stats.set(entry.command.group, { best: entry.score, first: entry.index });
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
			const name = entry.command.group;
			const last = result.at(-1);
			if (last !== undefined && last.group?.name === name) {
				last.commands.push(entry.command);
				continue;
			}
			result.push({
				group: name === undefined ? undefined : groupFor(name),
				id: `${baseId}-run-${String(result.length)}`,
				commands: [entry.command],
			});
		}
		return result;
	});

	// The highlight, the arrows and the pointer all follow the rendered order.
	const rendered = createMemo(() => {
		if (order() === "ranked") {
			return runs().flatMap((run) => run.commands);
		}
		return sections().flatMap((section) =>
			section.kind === "ungrouped" ? ungroupedCommands() : (commandsByGroup().get(section.group.name) ?? []),
		);
	});
	const enabledMatches = createMemo(() => rendered().filter((command) => !command.disabled));

	const highlighted = createMemo(() => enabledMatches().at(highlightIndex()));
	const highlightedId = () => {
		const command = highlighted();
		return command === undefined ? undefined : `${baseId}-${command.id}`;
	};

	// The highlight points at the first enabled match whenever the query, the
	// commands, the rank, the order or the open state change.
	createEffect(
		on([() => props.open, query, () => props.commands, () => props.rank, () => props.order], () => {
			setHighlightIndex(0);
		}),
	);

	const moveHighlight = (direction: 1 | -1) => {
		const count = enabledMatches().length;
		if (count === 0) return;
		setHighlightIndex((index) => (index + direction + count) % count);
	};

	const runCommand = (command: CommandPaletteCommand) => {
		props.onRun(command);
		props.onClose();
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
			if (command !== undefined) runCommand(command);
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
			<div class="command-palette-list" role="listbox" id={listId} aria-label={label()}>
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
			</div>
			<div class="command-palette-footer">
				<span>
					<Kbd>↑</Kbd>
					<Kbd>↓</Kbd> navigate
				</span>
				<span>
					<Kbd>↵</Kbd> run
				</span>
				<span>
					<Kbd>esc</Kbd> close
				</span>
			</div>
		</Modal>
	);
}
