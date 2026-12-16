import { For, Show, createMemo, omit } from "solid-js";
import type { JSX } from "@solidjs/web";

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
};

export type DataTableProps<T extends object> = {
	columns: DataTableColumn<T>[];
	rows: T[];
	rowKey: (row: T, index: number) => string;
	empty?: JSX.Element;
	onRowClick?: (row: T, index: number) => void;
	/** Accessible name for the table */
	label?: string;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "onClick">;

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
	const rest = omit(props, "columns", "rows", "rowKey", "empty", "onRowClick", "label", "class");

	// Read once: inline `columns={[…]}`/`rows={[…]}` are getters, so each read would rebuild JSX headers.
	const columns = createMemo(() => props.columns);
	const rows = createMemo(() => props.rows);

	const activate = (row: T, index: number) => {
		props.onRowClick?.(row, index);
	};

	const onKeyDown = (e: KeyboardEvent, row: T, index: number) => {
		if (e.key !== "Enter" && e.key !== " ") return;
		e.preventDefault();
		activate(row, index);
	};

	return (
		<div class={["data-table", props.class]} {...rest}>
			<Show when={rows().length > 0} fallback={<div class="data-table-empty">{props.empty ?? "No rows"}</div>}>
				<table class="data-table-table" aria-label={props.label}>
					<thead>
						<tr>
							<For each={columns()}>
								{(column) => (
									<th scope="col" class={cellClass(column)} style={column.width ? { width: column.width } : undefined}>
										{column.header}
									</th>
								)}
							</For>
						</tr>
					</thead>
					<tbody>
						<For each={rows()}>
							{(row, index) => (
								<tr
									data-key={props.rowKey(row, index())}
									class={props.onRowClick ? "data-table-row-clickable" : undefined}
									tabindex={props.onRowClick ? 0 : undefined}
									onClick={
										props.onRowClick
											? () => {
													activate(row, index());
												}
											: undefined
									}
									onKeyDown={
										props.onRowClick
											? (e) => {
													onKeyDown(e, row, index());
												}
											: undefined
									}
								>
									<For each={columns()}>
										{(column) => (
											<td class={cellClass(column)} data-label={labelOf(column)}>
												{column.render ? column.render(row, index()) : cellValue(row, column.key)}
											</td>
										)}
									</For>
								</tr>
							)}
						</For>
					</tbody>
				</table>
			</Show>
		</div>
	);
}
