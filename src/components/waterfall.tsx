import { For, Show, createMemo, createSignal, flush, omit, onSettled, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ariaBool } from "./aria";
import { Button } from "./button";
import { Chevron } from "./chevron";
import { focusByKey } from "./focus";
import { TimeAxis } from "./time-axis-view";
import { axisPercent, durationTicks, formatDuration, type AxisTick, type TimeRange } from "./time-axis";
import {
	defaultRange,
	spanGeometry,
	spanIndex,
	spanRows,
	type SpanGeometry,
	type SpanMeta,
	type WaterfallRow,
	type WaterfallSpan,
} from "./waterfall-model";
import { scrollTopToReveal, virtualWindow, type VirtualWindow } from "./virtual-window";

export type { WaterfallSpan, WaterfallTone } from "./waterfall-model";

export type WaterfallColumn<T = unknown> = {
	key: string;
	header: string;
	render: (span: WaterfallSpan<T>) => JSX.Element;
};

export type WaterfallMark = { time: number; label: string };

export type WaterfallProps<T = unknown> = {
	spans: readonly WaterfallSpan<T>[];
	/** Accessible name of the treegrid. */
	label: string;
	/** Zoom/pan window; default = min start → max end over every span. */
	range?: TimeRange;
	/** Vertical reference lines through every lane, labelled in the header only. */
	marks?: readonly WaterfallMark[];
	columns?: readonly WaterfallColumn<T>[];
	defaultExpanded?: boolean | string[];
	expanded?: string[];
	onExpandedChange?: (expanded: string[]) => void;
	selected?: string | null;
	onSelectedChange?: (id: string | null) => void;
	/** Keys that move focus to another row also select it (default false: Enter or Space selects). */
	selectionFollowsFocus?: boolean;
	/** Header of the span-name column (default "span"). */
	labelHeader?: string;
	/** Formats the bar gridcell's label and the trailing duration (default locale-free formatDuration). */
	formatTime?: (ms: number) => string;
	/** Fixed-height windowed scrolling; heights in px, rows must not wrap. */
	virtual?: { height: number; rowHeight: number };
	/** ClassValue, not string: the prop is forwarded into this component's own class array. */
	class?: JSX.ClassValue;
} & JSX.HTMLAttributes<HTMLDivElement>;

type Cursor = { row: string; cell: number };

const INTERACTIVE = "a, button, input, textarea, select, [contenteditable]";
const TYPEAHEAD_PAGE = 10;

const px = (value: number): string => `${String(value)}px`;

const clamp = (value: number, lo: number, hi: number): number => Math.max(lo, Math.min(value, hi));

const attrSelector = (value: string): string =>
	`[data-waterfall-id="${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"]`;

/** Structural view of a row for the row renderers: the row plus its global index (virtual). */
type RowEntry<T> = { row: WaterfallRow<T>; index: number };

/** Lane percent one mono axis character takes in a 260px lane; waterfall.css hides inner labels below that. */
const CHAR_PERCENT = 2.5;

/** Would this inner label touch the start or end label? Its gridline stays, only the text hides. */
const crowdsEdge = (tick: AxisTick, ticks: readonly AxisTick[]): boolean =>
	!tick.edge &&
	ticks.some(
		(edge) =>
			edge.edge !== null &&
			Math.abs(edge.percent - tick.percent) < (edge.label.length + tick.label.length / 2 + 1) * CHAR_PERCENT,
	);

/** What the narrowest lane (5.25rem in waterfall.css) holds, in axis characters. */
const NARROWEST_LANE_CHARS = 12;

/** A wider lane minimum, only when the start and end labels would not fit the narrowest one. */
const axisStyle = (ticks: readonly AxisTick[]): JSX.CSSProperties | undefined => {
	const chars = ticks.reduce((sum, tick) => (tick.edge ? sum + tick.label.length : sum), 1);
	return chars > NARROWEST_LANE_CHARS ? { "--waterfall-axis-chars": String(chars) } : undefined;
};

/** Is an interactive control inside the event's path — its keys and clicks are its own. */
const fromInteractive = (target: Element | null): boolean => target?.closest(INTERACTIVE) !== null;

const collectIds = <T,>(spans: readonly WaterfallSpan<T>[]): string[] =>
	spans.flatMap((span) => [span.id, ...(span.children ? collectIds(span.children) : [])]);

/** Tree-guide spec for one row: whether each ancestor (root-most first) has a following
   sibling, and whether the row itself is its parent's last child. */
const guidesFor = (index: Map<string, SpanMeta>, row: WaterfallRow): { ancestors: boolean[]; last: boolean } => {
	const chain: SpanMeta[] = [];
	let current = row.parentId !== null ? index.get(row.parentId) : undefined;
	while (current) {
		chain.unshift(current);
		current = current.parentId !== null ? index.get(current.parentId) : undefined;
	}
	return {
		ancestors: chain.slice(1).map((ancestor) => ancestor.posinset === ancestor.setsize),
		last: row.posinset === row.setsize,
	};
};

export function Waterfall<T = unknown>(props: WaterfallProps<T>) {
	const rest = omit(
		props,
		"spans",
		"label",
		"range",
		"marks",
		"columns",
		"defaultExpanded",
		"expanded",
		"onExpandedChange",
		"selected",
		"onSelectedChange",
		"selectionFollowsFocus",
		"labelHeader",
		"formatTime",
		"virtual",
		"class",
	);

	const columns = (): readonly WaterfallColumn<T>[] => props.columns ?? [];
	const formatTime = (): ((ms: number) => string) => props.formatTime ?? formatDuration;
	const anyChildren = (): boolean => props.spans.some((span) => (span.children?.length ?? 0) > 0);

	// `defaultExpanded` is read once by contract — the one-time seed, as Tree's.
	const initExpanded = (): string[] => {
		if (props.defaultExpanded === false) return [];
		if (Array.isArray(props.defaultExpanded)) return props.defaultExpanded;
		return collectIds(props.spans);
	};

	const [internalExpanded, setInternalExpanded] = createSignal<string[]>(untrack(initExpanded));
	const isExpandedControlled = (): boolean => props.expanded !== undefined;
	const expandedIds = (): string[] => (props.expanded !== undefined ? props.expanded : internalExpanded());

	const toggle = (id: string) => {
		const current = expandedIds();
		const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
		if (!isExpandedControlled()) setInternalExpanded(next);
		props.onExpandedChange?.(next);
	};

	const [internalSelected, setInternalSelected] = createSignal<string | null>(null);
	const isSelectedControlled = (): boolean => props.selected !== undefined;
	const selectedId = (): string | null => (props.selected !== undefined ? props.selected : internalSelected());

	/** The roving tab stop: `{ row, cell: -1 }` = row focus, `cell >= 0` = a cell (0 = rowheader,
	   1..n = columns, n+1 = the bar lane). */
	const [cursor, setCursor] = createSignal<Cursor | null>(null);

	const select = (id: string | null) => {
		if (!isSelectedControlled()) setInternalSelected(id);
		props.onSelectedChange?.(id);
	};

	const toggleSelection = (id: string) => {
		select(selectedId() === id ? null : id);
	};

	const rows = createMemo(() => spanRows(props.spans, expandedIds()));
	const meta = createMemo(() => spanIndex(props.spans));
	const range = createMemo<TimeRange>(() => props.range ?? defaultRange(props.spans));
	const geometries = createMemo(() => {
		const map = new Map<string, SpanGeometry | null>();
		for (const row of rows()) map.set(row.span.id, spanGeometry(row.span, range()));
		return map;
	});
	const ticks = createMemo(() => durationTicks(range(), 5));
	const marks = createMemo(() =>
		(props.marks ?? []).map((mark) => ({ percent: axisPercent(mark.time, range()), label: mark.label })),
	);

	// --- virtual mode ---------------------------------------------------------

	const [scrollTop, setScrollTop] = createSignal(0);
	let prev_win: VirtualWindow | null = null;
	const win = createMemo<VirtualWindow | null>(() => {
		const v = props.virtual;
		if (!v) return null;
		const next = virtualWindow({
			scrollTop: scrollTop(),
			height: v.height,
			rowHeight: v.rowHeight,
			count: rows().length,
		});
		const p = prev_win;
		if (
			p &&
			p.start === next.start &&
			p.end === next.end &&
			p.padTop === next.padTop &&
			p.padBottom === next.padBottom
		) {
			return p;
		}
		prev_win = next;
		return next;
	});

	const displayRows = createMemo<RowEntry<T>[]>(() => {
		const list = rows();
		const w = win();
		if (!w) return list.map((row, index) => ({ row, index }));
		return list.slice(w.start, w.end).map((row, offset) => ({ row, index: w.start + offset }));
	});

	let scroll_ref: HTMLDivElement | undefined;
	let table_ref: HTMLTableElement | undefined;

	onSettled(() => {
		const el = scroll_ref;
		if (el && el.scrollTop > 0) setScrollTop(el.scrollTop);
	});

	const onScroll = (event: { currentTarget: HTMLDivElement }) => {
		setScrollTop(event.currentTarget.scrollTop);
	};

	const pageRows = (): number => {
		const v = props.virtual;
		if (!v) return TYPEAHEAD_PAGE;
		return Math.max(1, Math.floor(v.height / v.rowHeight) - 1);
	};

	// --- keyboard (APG treegrid, rows first: Right moves into the cells) ------

	/** The row that holds the single tab stop: the cursor's row while visible, else the first. */
	const tabRow = createMemo(() => {
		const list = displayRows();
		const current = cursor()?.row;
		return list.some(({ row }) => row.span.id === current) ? current : list.at(0)?.row.span.id;
	});
	const tabCell = () => Math.min(cursor()?.cell ?? -1, columns().length + 1);

	const rowTabIndex = (id: string): number => (tabRow() === id && tabCell() === -1 ? 0 : -1);

	const cellTabIndex = (id: string, cell: number): number => (tabRow() === id && tabCell() === cell ? 0 : -1);

	const focusCursor = (target: Cursor, from: "key" | "pointer") => {
		const list = rows();
		const index = list.findIndex((row) => row.span.id === target.row);
		if (index === -1) return;
		const v = props.virtual;
		const top =
			v && index !== -1
				? scrollTopToReveal(index, {
						scrollTop: scrollTop(),
						height: v.height,
						rowHeight: v.rowHeight,
						count: list.length,
					})
				: 0;
		setCursor(target);
		if (v) setScrollTop(top);
		// The sanctioned handler-side DOM scrollTop write (moveFocus pattern): commit the state
		// writes first, then scroll, then focus — a window shift re-keys every row.
		flush();
		if (v && scroll_ref) scroll_ref.scrollTop = top;
		const selector =
			target.cell === -1
				? attrSelector(target.row)
				: `${attrSelector(target.row)} [data-waterfall-cell="${String(target.cell)}"]`;
		const element = table_ref?.querySelector<HTMLElement>(selector);
		if (from === "key") focusByKey(element);
		else element?.focus();
	};

	const resolveKey = (event: KeyboardEvent, list: WaterfallRow<T>[], index: number, cell: number): Cursor | null => {
		const entry = list.at(index);
		if (!entry) return null;
		const id = entry.span.id;
		const lastCell = columns().length + 1;
		const move = (next_index: number, next_cell = cell): Cursor | null => {
			const target = list.at(clamp(next_index, 0, list.length - 1));
			return target ? { row: target.span.id, cell: next_cell } : null;
		};
		if (cell === -1) {
			switch (event.key) {
				case "ArrowDown":
					return move(index + 1);
				case "ArrowUp":
					return move(index - 1);
				case "Home":
					return move(0);
				case "End":
					return move(list.length - 1);
				case "PageDown":
					return move(index + pageRows());
				case "PageUp":
					return move(index - pageRows());
				case "ArrowRight": {
					if (entry.hasChildren && !expandedIds().includes(id)) {
						toggle(id);
						return { row: id, cell: -1 };
					}
					return { row: id, cell: 0 };
				}
				case "ArrowLeft": {
					if (entry.hasChildren && expandedIds().includes(id)) {
						toggle(id);
						return { row: id, cell: -1 };
					}
					return entry.parentId !== null ? { row: entry.parentId, cell: -1 } : null;
				}
				case "Enter":
				case " ":
					toggleSelection(id);
					return { row: id, cell: -1 };
				default: {
					if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey || event.key === " ")
						return null;
					const needle = event.key.toLowerCase();
					const count = list.length;
					for (let step = 1; step <= count; step++) {
						const candidate = list.at((index + step) % count);
						if (candidate && candidate.span.label.toLowerCase().startsWith(needle)) {
							return { row: candidate.span.id, cell: -1 };
						}
					}
					return null;
				}
			}
		}
		switch (event.key) {
			case "ArrowRight":
				return cell < lastCell ? { row: id, cell: cell + 1 } : null;
			case "ArrowLeft": {
				if (cell > 0) return { row: id, cell: cell - 1 };
				if (entry.hasChildren && expandedIds().includes(id)) {
					toggle(id);
					return { row: id, cell: -1 };
				}
				return entry.parentId !== null ? { row: entry.parentId, cell: -1 } : null;
			}
			case "ArrowDown":
				return move(index + 1, cell);
			case "ArrowUp":
				return move(index - 1, cell);
			case "Home":
				return event.ctrlKey ? move(0) : { row: id, cell: 0 };
			case "End":
				return event.ctrlKey ? move(list.length - 1) : { row: id, cell: lastCell };
			case "PageDown":
				return move(index + pageRows(), cell);
			case "PageUp":
				return move(index - pageRows(), cell);
			case "Escape":
				return { row: id, cell: -1 };
			default:
				return null;
		}
	};

	const handleKeyDown = (event: KeyboardEvent) => {
		const target = event.target instanceof Element ? event.target : null;
		if (fromInteractive(target)) return;
		const id = target?.closest<HTMLElement>("[data-waterfall-id]")?.dataset.waterfallId;
		if (id === undefined) return;
		const list = rows();
		const index = list.findIndex((row) => row.span.id === id);
		if (index === -1) return;
		const cell = cursor()?.row === id ? tabCell() : -1;
		const next = resolveKey(event, list, index, cell);
		if (!next) return;
		event.preventDefault();
		// Enter and Space keep the row, so only a move gets here with another one.
		if (props.selectionFollowsFocus && next.row !== id && next.row !== selectedId()) select(next.row);
		focusCursor(next, "key");
	};

	// Focus guards: keys from the toggle button (or any control inside a cell) belong to that
	// control — a focusin that bubbles from a descendant must not move the tab stop. The cell
	// index resolves inside the handler (handler expressions must not read reactive values).
	const focusAt = (id: string, cell_of: () => number) => (event: FocusEvent & { currentTarget: HTMLElement }) => {
		if (event.target !== event.currentTarget) return;
		const cell = cell_of();
		const current = cursor();
		if (current?.row === id && current.cell === cell) return;
		setCursor({ row: id, cell });
	};

	const activateRow = (event: MouseEvent & { currentTarget: HTMLElement }, id: string) => {
		if (fromInteractive(event.target instanceof Element ? event.target : null)) return;
		toggleSelection(id);
	};

	const scrollStyle = (): JSX.CSSProperties => {
		const v = props.virtual;
		return v ? { height: px(v.height), "--waterfall-row-height": px(v.rowHeight) } : {};
	};

	const colSpan = (): number => columns().length + 2;

	const renderRow = (entry: RowEntry<T>) => {
		const id = entry.row.span.id;
		const geometry = (): SpanGeometry | null => geometries().get(id) ?? null;
		const expanded = (): boolean => expandedIds().includes(id);
		const selected = (): boolean => selectedId() === id;
		const tone = (): string | undefined =>
			entry.row.span.tone !== undefined && entry.row.span.tone !== "default" ? entry.row.span.tone : undefined;
		const durationText = (): string => formatTime()(entry.row.span.duration);
		const guides = (): { ancestors: boolean[]; last: boolean } => guidesFor(meta(), entry.row);
		const laneCell = (): number => columns().length + 1;
		const laneLabel = (): string => {
			const geometryNow = geometry();
			if (!geometryNow) return `${entry.row.span.label}: outside the visible range`;
			return `starts at ${formatTime()(entry.row.span.start)}, lasts ${formatTime()(entry.row.span.duration)}`;
		};

		return (
			<tr
				role="row"
				class={["waterfall-row", { "waterfall-row-selected": selected() }]}
				data-waterfall-id={id}
				data-waterfall-index={win() ? String(entry.index) : undefined}
				aria-level={entry.row.level + 1}
				aria-posinset={entry.row.posinset}
				aria-setsize={entry.row.setsize}
				aria-expanded={entry.row.hasChildren ? ariaBool(expanded()) : undefined}
				aria-selected={selected() ? "true" : "false"}
				aria-rowindex={win() ? entry.index + 2 : undefined}
				tabindex={rowTabIndex(id)}
				onFocus={focusAt(id, () => -1)}
				onClick={(event: MouseEvent & { currentTarget: HTMLElement }) => {
					activateRow(event, id);
				}}
			>
				<th
					scope="row"
					role="rowheader"
					class="waterfall-rh"
					data-waterfall-cell="0"
					tabindex={cellTabIndex(id, 0)}
					onFocus={focusAt(id, () => 0)}
				>
					<div class="waterfall-rh-body">
						<span class="waterfall-guides" aria-hidden="true">
							<For each={guides().ancestors}>
								{(was_last) => (
									<span
										class={was_last ? "waterfall-guide waterfall-guide-empty" : "waterfall-guide waterfall-guide-line"}
									/>
								)}
							</For>
							<Show when={entry.row.level > 0}>
								<span class={["waterfall-guide", guides().last ? "waterfall-guide-corner" : "waterfall-guide-tee"]} />
							</Show>
						</span>
						<Show when={entry.row.hasChildren}>
							<Button
								variant="ghost"
								icon
								size="sm"
								tabindex={-1}
								aria-label={expanded() ? "Collapse" : "Expand"}
								class="waterfall-toggle"
								onClick={() => {
									toggle(id);
									focusCursor({ row: id, cell: -1 }, "pointer");
								}}
							>
								<Chevron expanded={expanded()} size="0.75em" />
							</Button>
						</Show>
						<Show when={!entry.row.hasChildren && anyChildren()}>
							<span class="waterfall-toggle-spacer" aria-hidden="true" />
						</Show>
						<span class="waterfall-label">{entry.row.span.label}</span>
					</div>
				</th>
				<For each={columns()}>
					{(column, i) => (
						<td
							class="waterfall-col"
							role="gridcell"
							data-waterfall-cell={String(i() + 1)}
							tabindex={cellTabIndex(id, i() + 1)}
							onFocus={focusAt(id, () => i() + 1)}
						>
							{column.render(entry.row.span)}
						</td>
					)}
				</For>
				<td
					class="waterfall-lane"
					role="gridcell"
					data-waterfall-cell={String(laneCell())}
					aria-label={laneLabel()}
					aria-description={tone()}
					tabindex={cellTabIndex(id, laneCell())}
					onFocus={focusAt(id, () => laneCell())}
				>
					<For each={marks()}>
						{(mark) => (
							<span class="waterfall-mark" style={`--waterfall-mark: ${String(mark.percent)}%`} aria-hidden="true" />
						)}
					</For>
					<Show when={geometry()} fallback={<span class="waterfall-bar-void" aria-hidden="true" />}>
						{(geometry_now) => (
							<>
								<span
									class="waterfall-bar"
									data-tone={tone()}
									style={`--waterfall-start: ${String(geometry_now().start)}%; --waterfall-size: ${String(geometry_now().size)}%`}
									aria-hidden="true"
								/>
								<span
									class="waterfall-dur"
									data-tone={tone()}
									style={`--waterfall-end: ${String(geometry_now().end)}%`}
								>
									{durationText()}
								</span>
							</>
						)}
					</Show>
				</td>
			</tr>
		);
	};

	// A function, not an element: an element built here would claim hydration keys that the
	// empty state never renders, and everything after it on the page would miss.
	const table = () => (
		<table
			ref={(el) => (table_ref = el)}
			class="waterfall-table"
			role="treegrid"
			aria-label={props.label}
			aria-rowcount={win() ? rows().length + 1 : undefined}
			onKeyDown={handleKeyDown}
		>
			<thead role="rowgroup">
				<tr class="waterfall-row waterfall-head">
					<th scope="col" role="columnheader" class="waterfall-rh waterfall-rh-head">
						{props.labelHeader ?? "span"}
					</th>
					<For each={columns()}>
						{(column) => (
							<th scope="col" role="columnheader" class="waterfall-col-head">
								{column.header}
							</th>
						)}
					</For>
					<th scope="col" role="columnheader" class="waterfall-axis-cell" style={axisStyle(ticks())} aria-label="time">
						<Show when={marks().length > 0}>
							<div class="waterfall-marks" aria-hidden="true">
								<For each={marks()}>
									{(mark) => (
										<span
											class="waterfall-mark waterfall-mark-head"
											style={`--waterfall-mark: ${String(mark.percent)}%`}
										>
											<span class="waterfall-mark-label">{mark.label}</span>
										</span>
									)}
								</For>
							</div>
						</Show>
						<TimeAxis ticks={ticks()} hide={(tick) => crowdsEdge(tick, ticks())} />
					</th>
				</tr>
			</thead>
			<tbody role="rowgroup">
				<Show when={win()}>
					<tr class="waterfall-spacer" aria-hidden="true">
						<td colspan={colSpan()} style={{ height: px(win()?.padTop ?? 0) }} />
					</tr>
				</Show>
				<For each={displayRows()}>{renderRow}</For>
				<Show when={win()}>
					<tr class="waterfall-spacer" aria-hidden="true">
						<td colspan={colSpan()} style={{ height: px(win()?.padBottom ?? 0) }} />
					</tr>
				</Show>
			</tbody>
		</table>
	);

	return (
		<div class={["waterfall", props.class]} data-virtual={props.virtual ? "true" : undefined} {...rest}>
			<Show when={rows().length > 0} fallback={<div class="waterfall-empty">No spans</div>}>
				<Show when={props.virtual} fallback={table()}>
					<div class="waterfall-scroll" ref={(el) => (scroll_ref = el)} style={scrollStyle()} onScroll={onScroll}>
						{table()}
					</div>
				</Show>
			</Show>
		</div>
	);
}
