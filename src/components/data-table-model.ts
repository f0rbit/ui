/**
 * Pure sort + selection maths for DataTable. No DOM access, safe during SSR,
 * unit-tested directly. Collation is pinned to "en" with numeric ordering
 * (AD4) so a server and a client always agree on the order.
 */

/** The aria-sort tokens, so the state and the attribute have one source. */
export type DataTableSortDirection = "ascending" | "descending";

export type DataTableSort = { key: string; direction: DataTableSortDirection };

export type DataTableSortValue = string | number | Date | null;

/** Structural subset of `DataTableColumn` that the sorter needs. */
export type SortableColumn<T> = {
	key: string;
	/** Sort key; default: the row's raw `column.key` value */
	sortValue?: (row: T) => DataTableSortValue;
};

export type HeaderSelectionState = "none" | "some" | "all";

const collator = new Intl.Collator("en", { numeric: true });

function defaultValue(row: object, key: string): DataTableSortValue {
	const raw: unknown = Reflect.get(row, key);
	if (typeof raw === "string" || typeof raw === "number") return raw;
	if (raw instanceof Date) return raw;
	return null;
}

function toComparable(value: DataTableSortValue): string | number | null {
	if (value instanceof Date) return value.getTime();
	return value;
}

function baseCompare(a: string | number, b: string | number): number {
	if (typeof a === "number" && typeof b === "number") return a - b;
	return collator.compare(String(a), String(b));
}

/**
 * Rows sorted by `sort`. Stable (equal keys keep their input order), nulls
 * last in both directions. Without a sort, or when no column matches the sort
 * key, the input array is returned as-is.
 */
export function sortRows<T extends object>(
	rows: readonly T[],
	columns: readonly SortableColumn<T>[],
	sort: DataTableSort | null | undefined,
): T[] {
	if (!sort) return rows as T[];
	const sortKey = sort.key;
	const column = columns.find((candidate) => candidate.key === sortKey);
	if (!column) return rows as T[];
	const step = sort.direction === "descending" ? -1 : 1;

	const decorated = rows.map((row, index) => {
		const raw = column.sortValue ? column.sortValue(row) : defaultValue(row, column.key);
		return { row, index, value: toComparable(raw ?? null) };
	});
	decorated.sort((a, b) => {
		if (a.value === null || b.value === null) {
			if (a.value === null && b.value === null) return a.index - b.index;
			return a.value === null ? 1 : -1;
		}
		const order = baseCompare(a.value, b.value) * step;
		return order !== 0 ? order : a.index - b.index;
	});
	return decorated.map((entry) => entry.row);
}

/**
 * The sort that follows a header click: cycles ascending → descending →
 * ascending on the same column, and starts at ascending on a new one.
 */
export function nextSort(current: DataTableSort | null, key: string): DataTableSort {
	if (!current || current.key !== key) return { key, direction: "ascending" };
	return { key, direction: current.direction === "ascending" ? "descending" : "ascending" };
}

/**
 * Shift-range selection: the contiguous block of row keys between the two
 * indices, inclusive, in row order, in either direction. It replaces the
 * previous selection, as shift-click does in native lists.
 */
export function selectRange(keys: readonly string[], anchor: number, target: number): string[] {
	const lo = Math.max(0, Math.min(anchor, target));
	const hi = Math.min(keys.length, Math.max(anchor, target) + 1);
	return keys.slice(lo, hi);
}

/** The header checkbox state for a selection: none selected, some, or all. */
export function headerState(selected: number, selectable: number): HeaderSelectionState {
	if (selected <= 0 || selectable <= 0) return "none";
	if (selected >= selectable) return "all";
	return "some";
}
