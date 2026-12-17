import { Errored, For, Loading, Show, createEffect, createMemo, createSignal, createUniqueId } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./button";
import { IconClose } from "./icon";
import { Input } from "./input";
import { type Rank, type Ranked, rankItems, substringRank } from "./rank";
import { slot } from "./slot";
import { Spinner } from "./spinner";
import { useAnchoredPanel, useDocumentListener, useElementListener } from "./overlay";
import { ariaBool } from "./aria";
import { useAsyncOptions, type ScheduleFn } from "./async-options";

export type ComboboxOption<T> = {
	value: T;
	label: string;
	description?: string;
	/** Extra text the default rank matches against. */
	keywords?: string;
	disabled?: boolean;
};

/** Loads the options for a query; the server's order is kept as-is. */
export type ComboboxLoader<T> = (query: string, signal: AbortSignal) => Promise<readonly ComboboxOption<T>[]>;

export type ComboboxBase<T> = {
	/**
	 * Accessible name of the input and its listbox, shown as a visible caption unless hideLabel
	 * is set.
	 */
	label: string;
	/** Hide the visible caption; `label` stays the accessible name. */
	hideLabel?: boolean;
	/**
	 * Scores each option for the query: lower is better, null hides the option — a non-finite
	 * score (NaN, ±Infinity) also hides. Default: case-insensitive substring over label + keywords.
	 * Async modes keep the server's order, so a rank there is a type error.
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
	options: readonly ComboboxOption<T>[];
	/** Sync modes take no loader — `never` keeps the modes exclusive. */
	loadOptions?: never;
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
	options: readonly ComboboxOption<string>[];
	loadOptions?: never;
	value: string;
	/** Every keystroke, and on accepting a suggestion. */
	onChange: (value: string) => void;
	/** Enter with no suggestion highlighted (search fields); fires with the panel closed too. */
	onCommit?: (value: string) => void;
	/** A free combobox has no clear button — `never` makes the mode/prop mismatch a type error. */
	clearable?: never;
};

export type ComboboxAsyncSelectProps<T> = ComboboxBase<T> & {
	mode?: "select";
	/** Loads the options for the (debounced) query; server order is kept. */
	loadOptions: ComboboxLoader<T>;
	/** The loader replaces the option list — `never` makes passing both a type error. */
	options?: never;
	/** No client re-ranking in async mode — `never` makes a rank a type error. */
	rank?: never;
	/** The whole OPTION, not T: its label may not be in the current results. */
	value: ComboboxOption<T> | null;
	onChange: (option: ComboboxOption<T> | null) => void;
	/** Renders a clear button that calls onChange(null). */
	clearable?: boolean;
	onCommit?: never;
	/** Delay between a keystroke and the load it triggers (default 200ms). */
	debounceMs?: number;
	/**
	 * Injectable debounce scheduler (default setTimeout). Primarily for tests: a manual
	 * queue replaces real timers, so async tests never depend on wall-clock timing.
	 */
	schedule?: ScheduleFn;
	/** Shown by <Loading> while the first load is in flight (default "Searching…"). */
	loadingState?: JSX.Element;
	/** Shown by <Errored> when the load rejects; `retry` re-calls the loader. */
	errorState?: (error: unknown, retry: () => void) => JSX.Element;
};

export type ComboboxAsyncFreeProps = ComboboxBase<string> & {
	mode: "free";
	loadOptions: ComboboxLoader<string>;
	options?: never;
	rank?: never;
	value: string;
	onChange: (value: string) => void;
	onCommit?: (value: string) => void;
	clearable?: never;
	debounceMs?: number;
	/** Injectable debounce scheduler; see ComboboxAsyncSelectProps. */
	schedule?: ScheduleFn;
	loadingState?: JSX.Element;
	errorState?: (error: unknown, retry: () => void) => JSX.Element;
};

export type ComboboxProps<T> =
	| ComboboxSelectProps<T>
	| ComboboxFreeProps
	| ComboboxAsyncSelectProps<T>
	| ComboboxAsyncFreeProps;

/** Async results render in the loader's order: no rank, no filtering. */
const rankedList = <T,>(items: readonly ComboboxOption<T>[]): Ranked<ComboboxOption<T>>[] =>
	items.map((item, index) => ({ item, index, score: 0 }));

const statusRow = () => (
	<div class="combobox-status" role="status">
		<Spinner size="sm" />
		Searching…
	</div>
);

const errorMessage = (error: unknown) =>
	error instanceof Error && error.message !== "" ? error.message : "something went wrong";

const countRow = (count: number) => (
	<div class="sr-only" role="status">
		{count === 1 ? "1 result" : `${String(count)} results`}
	</div>
);

const isAsync = <T,>(props: ComboboxProps<T>): props is ComboboxAsyncSelectProps<T> | ComboboxAsyncFreeProps =>
	props.loadOptions !== undefined;

/**
 * One component with a `mode` discriminant: the mode decides the value's type (`T | null` vs
 * `string`), so the compiler rejects a free-text handler on a select combobox and vice versa.
 * Narrowing by mode crosses generic boundaries (a free combobox is always strings), so the
 * exported component dispatches to two mode components — the Accordion pattern — that feed a
 * mode-agnostic core. Behaviour per mode follows the plan's D10 table; `loadOptions` selects
 * the async variant of each mode, whose options come from a debounced, abortable loader.
 */
export function Combobox<T>(props: ComboboxProps<T>) {
	if (isAsync(props)) {
		return props.mode === "free" ? <AsyncFreeCombobox {...props} /> : <AsyncSelectCombobox {...props} />;
	}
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

function AsyncSelectCombobox<T>(props: ComboboxAsyncSelectProps<T>) {
	// The text being typed; null = the input shows the selected option's label. Blur and Escape
	// (while closed) drop the edit, so a half-typed value never becomes the value.
	const [typed, setTyped] = createSignal<string | null>(null);

	return (
		<ComboboxCore<T>
			{...props}
			mode="select"
			highlightOnType
			showEmptyState
			text={() => typed() ?? props.value?.label ?? ""}
			query={() => typed() ?? ""}
			onText={(text_value) => {
				setTyped(text_value);
			}}
			accept={(option) => {
				// Async select carries the whole option: its label may not be in the current results.
				props.onChange(option);
				setTyped(null);
			}}
			commit={() => undefined}
			onDismiss={() => setTyped(null)}
			isSelected={(option) => {
				const selected = props.value;
				return selected !== null && option.value === selected.value;
			}}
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

function AsyncFreeCombobox(props: ComboboxAsyncFreeProps) {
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
			onDismiss={() => undefined}
			isSelected={(option) => option.value === props.value}
		/>
	);
}

type ComboboxCoreProps<T> = {
	mode: "select" | "free";
	options?: readonly ComboboxOption<T>[];
	label: string;
	hideLabel?: boolean;
	rank?: Rank<ComboboxOption<T>>;
	placeholder?: string;
	emptyState?: JSX.Element;
	disabled?: boolean;
	error?: boolean;
	/** Async option source; absent = the sync array in `options`. */
	loadOptions?: ComboboxLoader<T>;
	debounceMs?: number;
	schedule?: ScheduleFn;
	loadingState?: JSX.Element;
	errorState?: (error: unknown, retry: () => void) => JSX.Element;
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
	const sourceOptions = () => props.options ?? [];

	const asyncState = useAsyncOptions<ComboboxOption<T>>({
		enabled: () => open() && props.loadOptions !== undefined,
		query: () => props.query(),
		load: (query_value, signal) => {
			const load = props.loadOptions;
			return load === undefined ? Promise.resolve([]) : load(query_value, signal);
		},
		debounceMs: () => props.debounceMs ?? 200,
		schedule: props.schedule,
	});

	// One scoring pass: matches() is the DOM order (score, then input order); enabledMatches() is
	// the roving set — the arrow keys wrap over it and disabled options never enter it. Async
	// mode keeps the server's order: the loader already ranked and filtered.
	const matches = createMemo(() =>
		props.loadOptions !== undefined
			? rankedList(asyncState.list())
			: rankItems(sourceOptions(), props.query(), props.rank ?? defaultRank),
	);
	const enabledMatches = createMemo(() => matches().filter((entry) => !entry.item.disabled));

	const highlighted = () => (highlight() < 0 ? undefined : enabledMatches().at(highlight()));
	const highlightedId = () => {
		const entry = highlighted();
		// Ids come from the option's index in the list, so they survive refiltering.
		return entry === undefined ? undefined : `${baseId}-opt-${String(entry.index)}`;
	};

	let expecting_landing = false;
	let seen_landing = 0;

	const close = () => {
		expecting_landing = false;
		setOpen(false);
		setHighlight(-1);
	};

	const openPanel = () => {
		// An explicit open (arrow key) is not a search: an empty answer keeps it open.
		expecting_landing = false;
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
		if (props.loadOptions !== undefined) {
			// Async: the loader decides the matches. The panel stays open while the
			// search runs (previous results, then the status row); free mode closes
			// again when a search lands empty. The rows on screen are now stale, so
			// the highlight is held clear until the fresh results land.
			expecting_landing = true;
			setOpen(true);
			setHighlight(-1);
			return;
		}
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

	const enabledFor = (query_value: string) =>
		(props.loadOptions !== undefined
			? rankedList(asyncState.list())
			: rankItems(sourceOptions(), query_value, props.rank ?? defaultRank)
		).filter((entry) => !entry.item.disabled);

	// Free mode: a landed search re-evaluates "open" the way the sync keystroke
	// path does — the panel closes when the landed results are empty. Select
	// mode: a landed typed search re-highlights per the normal rule (first
	// enabled match); the highlight was held clear while the stale rows showed.
	createEffect(
		() => ({
			landed: asyncState.landed(),
			free: props.mode === "free",
			open: open(),
			expecting: expecting_landing,
			rows: asyncState.list(),
		}),
		({ landed: landed_value, free, open: open_value, expecting, rows }) => {
			if (landed_value === seen_landing) return;
			seen_landing = landed_value;
			if (!open_value || !expecting) return;
			if (free) {
				// The flag outlives landings (cleared by close/openPanel): any landed-empty
				// search after typing closes, however many landings preceded it.
				if (rows.length === 0) close();
				return;
			}
			setHighlight(rows.some((item: ComboboxOption<T>) => !item.disabled) ? 0 : -1);
		},
	);

	const handleBlur = (event: FocusEvent) => {
		// Focus moving INTO the panel (a browser-initiated focus() on custom
		// errorState/loadingState content) is not a dismissal — the interaction
		// continues with the panel open and the text intact.
		if (
			open() &&
			event.relatedTarget instanceof Node &&
			panel_ref !== undefined &&
			panel_ref.contains(event.relatedTarget)
		)
			return;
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
			// While a refetch is pending, the rows on screen are stale: the
			// highlight is held clear, select mode ignores Enter entirely, and
			// free mode commits the typed text as usual.
			const stale = props.loadOptions !== undefined && asyncState.pending();
			const entry = open() && !stale ? highlighted() : undefined;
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

	// Async rows read the deferred answer: the first read suspends to <Loading>,
	// a refetch keeps the previous answer. The list rendering must therefore
	// stay inside the <Loading> boundary below; everything outside it (handlers,
	// aria attributes) reads the never-suspending mirrors instead.
	const panelEntries = createMemo(() => asyncState.results().map((item, index) => ({ item, index, score: 0 })));

	// Async rows come from a different list object than the highlight memo, so
	// the comparison goes by position; sync rows compare by identity.
	const isHighlighted = (entry: Ranked<ComboboxOption<T>>) =>
		props.loadOptions !== undefined ? highlighted()?.index === entry.index : highlighted() === entry;

	const optionRow = (entry: Ranked<ComboboxOption<T>>) => (
		<div
			role="option"
			id={`${baseId}-opt-${String(entry.index)}`}
			class="dropdown-item combobox-option"
			aria-selected={ariaBool(props.isSelected(entry.item))}
			aria-disabled={entry.item.disabled ? "true" : undefined}
			data-highlighted={isHighlighted(entry) ? "" : undefined}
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
	);

	const emptyRow = () =>
		props.showEmptyState ? (
			<div class="combobox-empty" role="presentation">
				{props.emptyState ?? "No matches"}
			</div>
		) : undefined;

	const loadingRow = () => props.loadingState ?? statusRow();

	const errorRow = (error: unknown, retry: () => void) =>
		props.errorState !== undefined ? (
			props.errorState(error, retry)
		) : (
			<div class="combobox-failed">
				<span>Couldn't load results ({errorMessage(error)})</span>
				<Button variant="secondary" size="sm" onClick={retry}>
					Retry
				</Button>
			</div>
		);

	const wrapperClass = () => ["combobox", { "combobox-disabled": props.disabled }, props.class];

	return (
		<div ref={(el) => (container_ref = el)} class={wrapperClass()}>
			<Show when={!props.hideLabel}>
				<span class="field-caption">{props.label}</span>
			</Show>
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
					aria-busy={props.loadOptions !== undefined ? (asyncState.pending() ? "true" : undefined) : undefined}
					class="dropdown-menu combobox-menu"
					// Keep focus on the input for every press inside the panel (option rows, the
					// default Retry, custom errorState/loadingState controls): the standard combobox
					// pattern — a mousedown's default would move focus off the input, and the blur
					// handler closes the panel before the click lands.
					onMouseDown={(event) => {
						event.preventDefault();
					}}
				>
					{props.loadOptions !== undefined ? (
						<Errored fallback={(error, retry) => errorRow(error(), retry)}>
							<Loading fallback={loadingRow()}>
								<Show when={asyncState.pending() || panelEntries().length > 0} fallback={emptyRow()}>
									<For each={panelEntries()}>{(entry) => optionRow(entry)}</For>
									<Show when={asyncState.pending()}>{panelEntries().length === 0 ? loadingRow() : statusRow()}</Show>
								</Show>
								<Show when={!asyncState.pending() && panelEntries().length > 0}>{countRow(panelEntries().length)}</Show>
							</Loading>
						</Errored>
					) : (
						<Show when={matches().length > 0} fallback={props.showEmptyState ? emptyRow() : undefined}>
							<For each={matches()}>{(entry) => optionRow(entry)}</For>
						</Show>
					)}
				</div>
			</Show>
		</div>
	);
}
