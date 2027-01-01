import { For, Show, createMemo, createSignal, flush, omit, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import {
	headerState,
	nextSort,
	selectRange,
	sortRows,
	type DataTableSort,
	type DataTableSortValue,
} from "./data-table-model";
import { focusByKey } from "./focus";
import { IconArrowDown, IconArrowUp } from "./icon";
import { scrollTopToReveal, virtualWindow, type VirtualWindow } from "./virtual-window";

export type DataTableAlign = "left" | "right" | "center";

export type DataTableColumn<T> = {
	key: string;
	header: JSX.Element;
	/** Label shown beside the value when rows stack on narrow containers; defaults to a string `header` */
	label?: string;
	align?: DataTableAlign;
	/** Tabular figures, right-aligned unless `align` says otherwise */
	numeric?: boolean;
	/** Any CSS width, e.g. "120px" or "20%" */
	width?: string;
	render?: (row: T, index: number) => JSX.Element;
	/** Renders an aria-sort header button */
	sortable?: boolean;
	/** Sort key; default: the row's raw `column.key` value */
	sortValue?: (row: T) => DataTableSortValue;
};

export type DataTableProps<T extends object> = {
	columns: DataTableColumn<T>[];
	rows: T[];
	rowKey: (row: T, index: number) => string;
	empty?: JSX.Element;
	onRowClick?: (row: T, index: number) => void;
	/** Accessible name for the table */
	label?: string;
	/** Controlled sort; passing it (even `null`) makes the header clicks report-only */
	sort?: DataTableSort | null;
	defaultSort?: DataTableSort | null;
	onSortChange?: (sort: DataTableSort) => void;
	/** Rows are already sorted (server-side); headers still show the state and fire onSortChange */
	manualSort?: boolean;
	/** Leading checkbox column with hover/focus reveal and a count line */
	selectable?: boolean;
	/** Controlled selection (rowKey values); passing it makes checkbox clicks report-only */
	selected?: string[];
	defaultSelected?: string[];
	onSelectedChange?: (keys: string[]) => void;
	/** Row checkbox label "Select {rowLabel}"; default rowKey */
	rowLabel?: (row: T, index: number) => string;
	/** Rows whose checkbox is skipped by select-all; rendered disabled */
	isRowSelectable?: (row: T) => boolean;
	/** Both count-line strings; default "{n} selected" / "{total} rows" */
	selectionText?: (selected: number, total: number) => string;
	/** Fixed-height windowed scrolling; heights in px */
	virtual?: { height: number; rowHeight: number; overscan?: number };
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "onClick">;

const NAV_KEYS = new Set(["ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"]);

// The native click already toggled the input, but the selection state is the source of truth:
// hand the pre-click value back so the bound `checked` applies the committed answer (a rejected
// controlled edit stays rejected). Never preventDefault the click instead: the browser restores
// the pre-click `checked` AFTER the handler, undoing the reactive write, and Solid reports an
// uncommitted input edit when a range select moves other rows.
const restoreChecked = (input: HTMLInputElement, before: boolean) => {
	input.checked = before;
};

const px = (value: number): string => `${String(value)}px`;

function cellValue(row: object, key: string): JSX.Element {
	const value: unknown = Reflect.get(row, key);
	if (value === undefined || value === null) return "";
	if (typeof value === "string" || typeof value === "number") return value;
	if (typeof value === "boolean" || typeof value === "bigint") return String(value);
	return JSON.stringify(value);
}

function alignOf<T>(column: DataTableColumn<T>): DataTableAlign {
	return column.align ?? (column.numeric ? "right" : "left");
}

function cellClass<T>(column: DataTableColumn<T>) {
	return [`data-table-align-${alignOf(column)}`, (column.numeric || alignOf(column) === "right") && "data-table-num"];
}

function labelOf<T>(column: DataTableColumn<T>): string {
	if (column.label !== undefined) return column.label;
	return typeof column.header === "string" ? column.header : "";
}

export function DataTable<T extends object>(props: DataTableProps<T>) {
	const rest = omit(
		props,
		"columns",
		"rows",
		"rowKey",
		"empty",
		"onRowClick",
		"label",
		"class",
		"sort",
		"defaultSort",
		"onSortChange",
		"manualSort",
		"selectable",
		"selected",
		"defaultSelected",
		"onSelectedChange",
		"rowLabel",
		"isRowSelectable",
		"selectionText",
		"virtual",
	);

	// Read once: inline `columns={[…]}`/`rows={[…]}` are getters, so each read would rebuild JSX headers.
	const columns = createMemo(() => props.columns);
	const rows = createMemo(() => props.rows);

	const [sortSignal, setSort] = createSignal<DataTableSort | null>(props.defaultSort ?? null);
	const [selectedSignal, setSelected] = createSignal<string[]>(props.defaultSelected ?? []);
	const [scrollTop, setScrollTop] = createSignal(0);
	const [activeRow, setActiveRow] = createSignal(0);

	let scroll_ref: HTMLDivElement | undefined;
	// Shift-range anchor: the last plain click, in row order. Handlers only.
	let anchor_index = -1;

	const sortState = createMemo<DataTableSort | null>(() => (props.sort !== undefined ? props.sort : sortSignal()));
	const selectedKeys = createMemo<string[]>(() => (props.selected !== undefined ? props.selected : selectedSignal()));

	const sortedRows = createMemo(() => (props.manualSort ? rows() : sortRows(rows(), columns(), sortState())));

	// Reference equality on the band: a scroll inside one window must not rebuild rows, so the
	// memo returns the previous object when start/end/pads are unchanged.
	let prev_win: VirtualWindow | null = null;
	const win = createMemo<VirtualWindow | null>(() => {
		const v = props.virtual;
		if (!v) {
			prev_win = null;
			return null;
		}
		const next = virtualWindow({
			scrollTop: scrollTop(),
			height: v.height,
			rowHeight: v.rowHeight,
			count: rows().length,
			overscan: v.overscan,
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

	const displayRows = createMemo(() => {
		const all = sortedRows();
		const w = win();
		if (!w) return all.map((row, index) => ({ row, index }));
		return all.slice(w.start, w.end).map((row, offset) => ({ row, index: w.start + offset }));
	});

	const selectableKeys = createMemo(() => {
		const isSelectable = props.isRowSelectable;
		const source = isSelectable ? sortedRows().filter((row) => isSelectable(row)) : sortedRows();
		return source.map((row, index) => props.rowKey(row, index));
	});

	const selectedCount = createMemo(() => selectedKeys().length);
	const headState = createMemo(() => headerState(selectedCount(), selectableKeys().length));

	const keyOf = (row: T, index: number): string => props.rowKey(row, index);

	const sortOf = (column: DataTableColumn<T>) => {
		const current = sortState();
		return current && current.key === column.key ? current.direction : undefined;
	};

	const commitSelection = (next: string[]) => {
		if (props.selected === undefined) setSelected(next);
		props.onSelectedChange?.(next);
	};

	const allKeys = createMemo(() => sortedRows().map((row, index) => props.rowKey(row, index)));

	const toggleRow = (key: string, index: number, shift: boolean) => {
		if (shift && anchor_index >= 0) {
			commitSelection(selectRange(allKeys(), anchor_index, index));
			return;
		}
		anchor_index = index;
		const current = selectedKeys();
		commitSelection(current.includes(key) ? current.filter((k) => k !== key) : [...current, key]);
	};

	const selectAll = () => {
		anchor_index = -1;
		commitSelection(headState() === "all" ? [] : selectableKeys());
	};

	const clearSelection = () => {
		anchor_index = -1;
		commitSelection([]);
	};

	const requestSort = (key: string) => {
		const next = nextSort(sortState(), key);
		if (props.sort === undefined) setSort(next);
		props.onSortChange?.(next);
	};

	const rowLabelOf = (row: T, index: number): string => {
		const label = props.rowLabel;
		return label ? label(row, index) : keyOf(row, index);
	};

	const selectionLabel = (): string => {
		const custom = props.selectionText;
		return custom ? custom(selectedCount(), rows().length) : `${String(selectedCount())} selected`;
	};

	const totalLabel = (): string => {
		const custom = props.selectionText;
		return custom ? custom(0, rows().length) : `${String(rows().length)} rows`;
	};

	const rowClass = (row: T, index: number): string | undefined => {
		const clickable = !!props.onRowClick;
		const isSelected = !!props.selectable && selectedKeys().includes(keyOf(row, index));
		if (!clickable && !isSelected) return undefined;
		return [clickable ? "data-table-row-clickable" : undefined, isSelected ? "data-table-row-selected" : undefined]
			.filter(Boolean)
			.join(" ");
	};

	const rowTabindex = (index: number): number | undefined => {
		if (!props.onRowClick) return undefined;
		if (!props.virtual) return 0;
		return index === activeRow() ? 0 : -1;
	};

	const rowDisabled = (row: T): boolean | undefined => {
		const check = props.isRowSelectable;
		return check ? !check(row) : undefined;
	};

	const colSpan = (): number => columns().length + (props.selectable ? 1 : 0);

	// Card mode (narrow containers) restyles thead into a compact toolbar — but only when it
	// holds interactive controls (select-all / sort buttons). Without them the visually-hidden
	// thead stays: no focusable control may ever be invisible.
	const hasCardToolbar = (): boolean =>
		props.selectable === true || columns().some((column) => column.sortable === true);

	// A virtual scroller whose rows are not focusable needs a keyboard-reachable scroll region
	// (WCAG 2.1.1); LogViewer's viewport pattern.
	const isScrollRegion = (): boolean => !!props.virtual && !props.onRowClick;
	const regionLabel = (): string => props.label ?? "Table rows";

	const pageRows = (): number => {
		const v = props.virtual;
		if (!v) return 1;
		return Math.max(1, Math.floor(v.height / v.rowHeight) - 1);
	};

	const moveFocus = (target: number) => {
		const count = rows().length;
		if (count === 0) return;
		const next = Math.max(0, Math.min(target, count - 1));
		const v = props.virtual;
		const top = v
			? scrollTopToReveal(next, { scrollTop: scrollTop(), height: v.height, rowHeight: v.rowHeight, count })
			: 0;
		setActiveRow(next);
		if (v) setScrollTop(top);
		flush();
		if (scroll_ref) scroll_ref.scrollTop = top;
		focusByKey(scroll_ref?.querySelector<HTMLElement>(`[data-row-index="${String(next)}"]`));
	};

	const activate = (row: T, index: number) => {
		if (props.virtual) setActiveRow(index);
		props.onRowClick?.(row, index);
	};

	const rowKeydown = (e: KeyboardEvent, row: T, index: number) => {
		if (props.virtual && props.onRowClick && NAV_KEYS.has(e.key)) {
			e.preventDefault();
			if (e.key === "ArrowDown") moveFocus(index + 1);
			else if (e.key === "ArrowUp") moveFocus(index - 1);
			else if (e.key === "Home") moveFocus(0);
			else if (e.key === "End") moveFocus(rows().length - 1);
			else if (e.key === "PageDown") moveFocus(index + pageRows());
			else moveFocus(index - pageRows());
			return;
		}
		if (e.key !== "Enter" && e.key !== " ") return;
		e.preventDefault();
		activate(row, index);
	};

	const scrollStyle = (): JSX.CSSProperties => ({
		height: px(props.virtual?.height ?? 0),
		"--data-table-row-height": px(props.virtual?.rowHeight ?? 0),
	});

	onSettled(() => {
		const el = scroll_ref;
		if (el && el.scrollTop > 0) setScrollTop(el.scrollTop);
	});

	// A function, not an element: see Waterfall's table.
	const table = () => (
		<table
			class="data-table-table"
			aria-label={props.label}
			aria-rowcount={win() ? rows().length + 1 : undefined}
			data-card-toolbar={hasCardToolbar() ? "" : undefined}
		>
			<thead>
				<tr>
					<Show when={props.selectable}>
						<th scope="col" class="data-table-select">
							<Checkbox
								aria-label="Select all rows"
								indeterminate={headState() === "some"}
								checked={headState() === "all"}
								onClick={(e) => {
									const before = headState() === "all";
									selectAll();
									restoreChecked(e.currentTarget, before);
								}}
							/>
						</th>
					</Show>
					<For each={columns()}>
						{(column) => (
							<th
								scope="col"
								class={[...cellClass(column), column.sortable && "data-table-sortable"]}
								style={column.width ? { width: column.width } : undefined}
								aria-sort={sortOf(column)}
							>
								{column.sortable ? (
									<button
										type="button"
										class={[
											"data-table-sort",
											(alignOf(column) === "right" || column.numeric) && "data-table-sort-end",
										]}
										onClick={() => {
											requestSort(column.key);
										}}
									>
										<span class="data-table-sort-label">{column.header}</span>
										<span class="data-table-sort-icons" aria-hidden="true">
											<IconArrowUp size="0.625rem" data-active={sortOf(column) === "ascending" ? "" : undefined} />
											<IconArrowDown size="0.625rem" data-active={sortOf(column) === "descending" ? "" : undefined} />
										</span>
									</button>
								) : (
									column.header
								)}
							</th>
						)}
					</For>
				</tr>
			</thead>
			<tbody>
				<Show when={win()}>
					<tr class="data-table-spacer" aria-hidden="true">
						<td colspan={colSpan()} style={{ height: px(win()?.padTop ?? 0) }} />
					</tr>
				</Show>
				<For each={displayRows()}>
					{(entry) => (
						<tr
							data-key={keyOf(entry.row, entry.index)}
							data-row-index={win() ? String(entry.index) : undefined}
							aria-rowindex={win() ? entry.index + 2 : undefined}
							class={rowClass(entry.row, entry.index)}
							tabindex={rowTabindex(entry.index)}
							onClick={
								props.onRowClick
									? () => {
											activate(entry.row, entry.index);
										}
									: undefined
							}
							onKeyDown={
								props.onRowClick
									? (e) => {
											rowKeydown(e, entry.row, entry.index);
										}
									: undefined
							}
						>
							<Show when={props.selectable}>
								<td class="data-table-select">
									<Checkbox
										aria-label={`Select ${rowLabelOf(entry.row, entry.index)}`}
										checked={selectedKeys().includes(keyOf(entry.row, entry.index))}
										disabled={rowDisabled(entry.row)}
										onClick={(e) => {
											const key = keyOf(entry.row, entry.index);
											const before = selectedKeys().includes(key);
											toggleRow(key, entry.index, e.shiftKey);
											restoreChecked(e.currentTarget, before);
										}}
									/>
								</td>
							</Show>
							<For each={columns()}>
								{(column) => (
									<td class={cellClass(column)} data-label={labelOf(column)}>
										{column.render ? column.render(entry.row, entry.index) : cellValue(entry.row, column.key)}
									</td>
								)}
							</For>
						</tr>
					)}
				</For>
				<Show when={win()}>
					<tr class="data-table-spacer" aria-hidden="true">
						<td colspan={colSpan()} style={{ height: px(win()?.padBottom ?? 0) }} />
					</tr>
				</Show>
			</tbody>
		</table>
	);

	return (
		<div
			class={["data-table", props.class]}
			data-selectable={props.selectable ? "" : undefined}
			data-selecting={props.selectable && selectedCount() > 0 ? "" : undefined}
			data-virtual={props.virtual ? "" : undefined}
			{...rest}
		>
			<Show when={rows().length > 0} fallback={<div class="data-table-empty">{props.empty ?? "No rows"}</div>}>
				<Show when={props.selectable}>
					<div class="data-table-selection" role="status">
						<Show when={selectedCount() > 0} fallback={<span>{totalLabel()}</span>}>
							<strong>{selectionLabel()}</strong>
							<span aria-hidden="true">·</span>
							<Button
								variant="ghost"
								size="sm"
								class="data-table-selection-clear"
								aria-label="Clear selection"
								onClick={clearSelection}
							>
								Clear
							</Button>
						</Show>
					</div>
				</Show>
				<Show when={win()} fallback={table()}>
					<div
						class="data-table-scroll"
						ref={(el) => (scroll_ref = el)}
						role={isScrollRegion() ? "region" : undefined}
						aria-label={isScrollRegion() ? regionLabel() : undefined}
						tabindex={isScrollRegion() ? 0 : undefined}
						style={scrollStyle()}
						onScroll={(event) => {
							setScrollTop(event.currentTarget.scrollTop);
						}}
					>
						{table()}
					</div>
				</Show>
			</Show>
		</div>
	);
}
