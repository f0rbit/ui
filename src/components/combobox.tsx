import { For, Show, createMemo, createSignal, createUniqueId } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./button";
import { IconClose } from "./icon";
import { Input } from "./input";
import { type Rank, rankItems, substringRank } from "./rank";
import { slot } from "./slot";
import { useAnchoredPanel, useDocumentListener, useElementListener } from "./overlay";
import { ariaBool } from "./aria";

export type ComboboxOption<T> = {
	value: T;
	label: string;
	description?: string;
	/** Extra text the default rank matches against. */
	keywords?: string;
	disabled?: boolean;
};

export type ComboboxBase<T> = {
	options: readonly ComboboxOption<T>[];
	/** Accessible name of the input and its listbox. */
	label: string;
	/**
	 * Scores each option for the query: lower is better, null hides the option — a non-finite
	 * score (NaN, ±Infinity) also hides. Default: case-insensitive substring over label + keywords.
	 */
	rank?: Rank<ComboboxOption<T>>;
	placeholder?: string;
	/** Select mode only: shown when nothing matches. Free mode closes the list instead. */
	emptyState?: JSX.Element;
	disabled?: boolean;
	error?: boolean;
	class?: string;
};

export type ComboboxSelectProps<T> = ComboboxBase<T> & {
	mode?: "select";
	value: T | null;
	onChange: (value: T | null) => void;
	/** Renders a clear button that calls onChange(null). */
	clearable?: boolean;
	/** A select combobox takes no commit handler — `never` makes the mode/handler mismatch a type error. */
	onCommit?: never;
};

export type ComboboxFreeProps = ComboboxBase<string> & {
	mode: "free";
	/** The typed text IS the value; options are suggestions. */
	value: string;
	/** Every keystroke, and on accepting a suggestion. */
	onChange: (value: string) => void;
	/** Enter with no suggestion highlighted (search fields); fires with the panel closed too. */
	onCommit?: (value: string) => void;
	/** A free combobox has no clear button — `never` makes the mode/prop mismatch a type error. */
	clearable?: never;
};

export type ComboboxProps<T> = ComboboxSelectProps<T> | ComboboxFreeProps;

/**
 * One component with a `mode` discriminant: the mode decides the value's type (`T | null` vs
 * `string`), so the compiler rejects a free-text handler on a select combobox and vice versa.
 * Narrowing by mode crosses generic boundaries (a free combobox is always strings), so the
 * exported component dispatches to two mode components — the Accordion pattern — that feed a
 * mode-agnostic core. Behaviour per mode follows the plan's D10 table.
 */
export function Combobox<T>(props: ComboboxProps<T>) {
	return props.mode === "free" ? <FreeCombobox {...props} /> : <SelectCombobox {...props} />;
}

function SelectCombobox<T>(props: ComboboxSelectProps<T>) {
	// The text being typed; null = the input shows the selected option's label. Blur and Escape
	// (while closed) drop the edit, so a half-typed value never becomes the value.
	const [typed, setTyped] = createSignal<string | null>(null);

	const selected = () => {
		const value = props.value;
		return props.options.find((option: ComboboxOption<T>) => option.value === value) ?? null;
	};

	return (
		<ComboboxCore<T>
			{...props}
			mode="select"
			highlightOnType
			showEmptyState
			text={() => typed() ?? selected()?.label ?? ""}
			query={() => typed() ?? ""}
			onText={(text_value) => {
				setTyped(text_value);
			}}
			accept={(option) => {
				props.onChange(option.value);
				setTyped(null);
			}}
			commit={() => undefined}
			// Blur reverts the text; Escape while closed reverts it too, without holding the event.
			onDismiss={() => setTyped(null)}
			isSelected={(option) => option.value === props.value}
			trailing={
				<Show when={props.clearable && props.value !== null}>
					<Button
						variant="ghost"
						icon
						label={`Clear ${props.label}`}
						class="combobox-clear"
						disabled={props.disabled}
						onClick={() => {
							props.onChange(null);
							setTyped(null);
						}}
					>
						<IconClose />
					</Button>
				</Show>
			}
		/>
	);
}

function FreeCombobox(props: ComboboxFreeProps) {
	return (
		<ComboboxCore
			{...props}
			mode="free"
			highlightOnType={false}
			showEmptyState={false}
			text={() => props.value}
			query={() => props.value}
			onText={(text_value) => {
				props.onChange(text_value);
			}}
			accept={(option) => {
				props.onChange(option.value);
			}}
			commit={(text_value) => {
				props.onCommit?.(text_value);
			}}
			// The text is never cleared or changed on dismiss — blur and Escape keep what was typed.
			onDismiss={() => undefined}
			isSelected={(option) => option.value === props.value}
		/>
	);
}
type ComboboxCoreProps<T> = {
	mode: "select" | "free";
	options: readonly ComboboxOption<T>[];
	label: string;
	rank?: Rank<ComboboxOption<T>>;
	placeholder?: string;
	emptyState?: JSX.Element;
	disabled?: boolean;
	error?: boolean;
	/** Highlight the first enabled match on each keystroke (select mode); free mode stays unhighlighted. */
	highlightOnType: boolean;
	/** A no-match panel shows `emptyState` (select mode); free mode never opens without matches. */
	showEmptyState: boolean;
	/** What the input shows. */
	text: () => string;
	/** What the options are filtered by (select mode: the typed text only). */
	query: () => string;
	/** A keystroke changed the text. */
	onText: (text: string) => void;
	/** The highlighted option was confirmed (Enter or click). */
	accept: (option: ComboboxOption<T>) => void;
	/** Enter with nothing highlighted (free mode commits the text; select mode: a no-op). */
	commit: (text: string) => void;
	/** Blur or Escape while closed: select mode reverts the text, free mode keeps it. */
	onDismiss: () => void;
	isSelected: (option: ComboboxOption<T>) => boolean;
	/** Extra control in the field row (the select mode's clear button). */
	trailing?: JSX.Element;
	class?: string;
};

function ComboboxCore<T>(props: ComboboxCoreProps<T>) {
	const [open, setOpen] = createSignal(false);
	// Index into the enabled matches; -1 = nothing highlighted (aria-activedescendant is absent).
	const [highlight, setHighlight] = createSignal(-1);
	const baseId = createUniqueId();
	const listId = `${baseId}-list`;
	// Read exactly once: a slot read in both a <Show when> and its body breaks hydration.
	const trailing = slot(() => props.trailing);

	let container_ref: HTMLDivElement | undefined;
	let field_ref: HTMLDivElement | undefined;
	let panel_ref: HTMLDivElement | undefined;

	const defaultRank = substringRank((option: ComboboxOption<T>) => `${option.label} ${option.keywords ?? ""}`);
	const enabledFor = (query: string) =>
		rankItems(props.options, query, props.rank ?? defaultRank).filter((entry) => !entry.item.disabled);

	// One scoring pass: matches() is the DOM order (score, then input order); enabledMatches() is
	// the roving set — the arrow keys wrap over it and disabled options never enter it.
	const matches = createMemo(() => rankItems(props.options, props.query(), props.rank ?? defaultRank));
	const enabledMatches = createMemo(() => matches().filter((entry) => !entry.item.disabled));

	const highlighted = () => (highlight() < 0 ? undefined : enabledMatches().at(highlight()));
	const highlightedId = () => {
		const entry = highlighted();
		// Ids come from the option's index in `options`, so they survive refiltering.
		return entry === undefined ? undefined : `${baseId}-opt-${String(entry.index)}`;
	};

	const close = () => {
		setOpen(false);
		setHighlight(-1);
	};

	const openPanel = () => {
		setOpen(true);
		setHighlight(enabledMatches().length > 0 ? 0 : -1);
	};

	const moveHighlight = (direction: 1 | -1) => {
		const count = enabledMatches().length;
		if (count === 0) return;
		setHighlight((index) => (index < 0 ? (direction === 1 ? 0 : count - 1) : (index + direction + count) % count));
	};

	const handleInput = (text_value: string) => {
		props.onText(text_value);
		const hasMatches = enabledFor(text_value).length > 0;
		if (props.highlightOnType) {
			// Select mode: the panel stays open on no matches and the empty state shows.
			setOpen(true);
			setHighlight(hasMatches ? 0 : -1);
		} else {
			// Free mode: no matches close the panel; typing continues.
			setOpen(hasMatches);
			setHighlight(-1);
		}
	};

	const handleBlur = () => {
		if (open()) close();
		props.onDismiss();
	};

	const handlePointerDown = (event: PointerEvent) => {
		if (!open()) return;
		if (event.target instanceof Node && container_ref?.contains(event.target)) return;
		close();
	};

	// Native listener on the wrapper (not Solid's delegated onKeyDown, which runs at document):
	// Escape must stop here with stopPropagation — but ONLY when it closed the list — so an
	// enclosing Modal's document listener doesn't close itself too. Escape while closed mutates
	// the text (select mode reverts it) but bubbles.
	const handleKeyDown = (event: KeyboardEvent) => {
		if (props.disabled) return;
		if (event.key === "Escape") {
			if (open()) {
				close();
				event.stopPropagation();
				return;
			}
			props.onDismiss();
			return;
		}
		if (event.key === "ArrowDown" && !open()) {
			// Down/Alt+Down open; the first enabled match is highlighted either way.
			event.preventDefault();
			openPanel();
			return;
		}
		if (event.key === "ArrowUp" && !open()) return;
		if (open() && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
			event.preventDefault();
			moveHighlight(event.key === "ArrowDown" ? 1 : -1);
			return;
		}
		if (event.key === "Enter") {
			const entry = open() ? highlighted() : undefined;
			// Select mode keeps the list open on Enter without a match; free mode commits the text
			// with the panel closed too (search fields).
			if (entry !== undefined || props.mode === "free") {
				event.preventDefault();
				if (entry !== undefined) props.accept(entry.item);
				else props.commit(props.text());
				close();
			}
		}
	};

	useDocumentListener("pointerdown", handlePointerDown);
	useElementListener(() => container_ref, "keydown", handleKeyDown);

	useAnchoredPanel({
		open,
		// The field wrapper anchors the panel, so the list aligns with the field's start edge.
		trigger: () => field_ref,
		panel: () => panel_ref,
		side: () => "bottom",
		align: () => "start",
	});

	const wrapperClass = () => ["combobox", { "combobox-disabled": props.disabled }, props.class];

	return (
		<div ref={(el) => (container_ref = el)} class={wrapperClass()}>
			<div class={["combobox-field", { "combobox-error": props.error === true }]} ref={(el) => (field_ref = el)}>
				<Input
					role="combobox"
					aria-label={props.label}
					aria-autocomplete="list"
					aria-expanded={ariaBool(open())}
					aria-controls={listId}
					aria-activedescendant={highlightedId()}
					autocomplete="off"
					placeholder={props.placeholder}
					value={props.text()}
					disabled={props.disabled}
					error={props.error}
					onInput={(e) => {
						handleInput(e.currentTarget.value);
					}}
					onBlur={handleBlur}
				/>
				<Show when={trailing.filled()}>{trailing()}</Show>
			</div>
			<Show when={open()}>
				<div
					ref={(el) => (panel_ref = el)}
					id={listId}
					role="listbox"
					aria-label={props.label}
					class="dropdown-menu combobox-menu"
				>
					<Show
						when={matches().length > 0}
						fallback={
							props.showEmptyState ? (
								<div class="combobox-empty" role="presentation">
									{props.emptyState ?? "No matches"}
								</div>
							) : undefined
						}
					>
						<For each={matches()}>
							{(entry) => (
								<div
									role="option"
									id={`${baseId}-opt-${String(entry.index)}`}
									class="dropdown-item combobox-option"
									aria-selected={ariaBool(props.isSelected(entry.item))}
									aria-disabled={entry.item.disabled ? "true" : undefined}
									data-highlighted={highlighted() === entry ? "" : undefined}
									// Keep focus on the input while an option is clicked, so the blur
									// handler can't close the panel before the click lands.
									onMouseDown={(e) => {
										e.preventDefault();
									}}
									onClick={() => {
										if (entry.item.disabled) return;
										props.accept(entry.item);
										close();
									}}
								>
									<span>{entry.item.label}</span>
									<Show when={entry.item.description}>
										<span class="text-muted text-xs">{entry.item.description}</span>
									</Show>
								</div>
							)}
						</For>
					</Show>
				</div>
			</Show>
		</div>
	);
}
