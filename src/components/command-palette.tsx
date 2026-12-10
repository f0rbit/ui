import { type JSX, Show, For, createEffect, createMemo, createSignal, createUniqueId, on } from "solid-js";
import { Modal } from "./modal";
import { Kbd } from "./kbd";

export type CommandPaletteCommand = {
	id: string;
	label: string;
	group?: string;
	/** Right-aligned hint, rendered in a .command-palette-hint span. */
	shortcut?: JSX.Element;
	keywords?: string;
	disabled?: boolean;
};

export type CommandPaletteProps = {
	open: boolean;
	onClose: () => void;
	commands: readonly CommandPaletteCommand[];
	onRun: (command: CommandPaletteCommand) => void;
	/** Overrides the default case-insensitive substring match over label + keywords. */
	filter?: (query: string, command: CommandPaletteCommand) => boolean;
	placeholder?: string;
	emptyState?: JSX.Element;
	/** Accessible name of the palette (dialog and listbox). */
	label?: string;
};

const defaultFilter = (query: string, command: CommandPaletteCommand) =>
	query === "" || `${command.label} ${command.keywords ?? ""}`.toLowerCase().includes(query.toLowerCase());

type PaletteGroup = { name: string; id: string };

function SearchIcon() {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width="16"
			height="16"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<circle cx="11" cy="11" r="8" />
			<path d="m21 21-4.3-4.3" />
		</svg>
	);
}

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
 * A command palette over a Modal: a combobox input filters a flat list of commands
 * (ungrouped first, then groups in first-appearance order). The highlight follows
 * the arrow keys (wrapping, skipping disabled) and the pointer; Enter or a click
 * runs the command and closes. Escape and the focus trap belong to the Modal.
 */
export function CommandPalette(props: CommandPaletteProps) {
	const [query, setQuery] = createSignal("");
	const [highlightIndex, setHighlightIndex] = createSignal(0);
	const baseId = createUniqueId();
	const listId = `${baseId}-list`;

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

	const matches = () => {
		const filter = props.filter ?? defaultFilter;
		return props.commands.filter((command) => filter(query(), command));
	};
	const enabledMatches = createMemo(() => matches().filter((command) => !command.disabled));
	const ungroupedMatches = createMemo(() => matches().filter((command) => command.group === undefined));

	// Group objects are stable per name, so their rows (and the shortcut JSX inside
	// them) survive refiltering. The registry outlives a group's disappearance; the
	// result lists every group with at least one current match, in first-appearance order.
	const groupRegistry = new Map<string, PaletteGroup>();
	const groups = createMemo(() => {
		const result: PaletteGroup[] = [];
		const seen = new Set<string>();
		for (const command of matches()) {
			const name = command.group;
			if (name === undefined || seen.has(name)) continue;
			seen.add(name);
			let group = groupRegistry.get(name);
			if (group === undefined) {
				group = { name, id: `${baseId}-group-${String(groupRegistry.size)}` };
				groupRegistry.set(name, group);
			}
			result.push(group);
		}
		return result;
	});

	const highlighted = createMemo(() => enabledMatches().at(highlightIndex()));
	const highlightedId = () => {
		const command = highlighted();
		return command === undefined ? undefined : `${baseId}-${command.id}`;
	};

	// The highlight points at the first enabled match whenever the query, the
	// commands or the open state change.
	createEffect(on([() => props.open, query, () => props.commands], () => setHighlightIndex(0)));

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

	return (
		<Modal open={props.open} onClose={props.onClose} class="command-palette" aria-label={label()}>
			<div class="command-palette-search">
				<SearchIcon />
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
					<For each={ungroupedMatches()}>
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
					<For each={groups()}>
						{(group) => (
							<div role="group" aria-labelledby={group.id}>
								<div class="group-label command-palette-group-label" id={group.id} role="presentation">
									{group.name}
								</div>
								<For each={matches().filter((command) => command.group === group.name)}>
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
							</div>
						)}
					</For>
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
