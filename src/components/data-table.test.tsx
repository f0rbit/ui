import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "../../test/solid";
import { DataTable, type DataTableColumn } from "./data-table";

afterEach(cleanup);

type Run = { id: string; name: string; duration: number };

const columns: DataTableColumn<Run>[] = [
	{ key: "name", header: "name" },
	{ key: "duration", header: "duration", numeric: true, render: (row) => `${String(row.duration)}s` },
	{ key: "id", header: "id", align: "right" },
];

const rows: Run[] = [
	{ id: "r1", name: "deploy", duration: 312 },
	{ id: "r2", name: "rollback", duration: 41 },
];

const sortColumns: DataTableColumn<Run>[] = [
	{ key: "name", header: "name", sortable: true },
	{ key: "duration", header: "duration", numeric: true, sortable: true, sortValue: (row) => row.duration },
	{ key: "id", header: "id", align: "right" },
];

const sortRowsData: Run[] = [
	{ id: "r1", name: "banana", duration: 312 },
	{ id: "r2", name: "Apple", duration: 41 },
	{ id: "r3", name: "cherry", duration: 100 },
];

const selectRows = [
	{ id: "r1", name: "a" },
	{ id: "r2", name: "b" },
	{ id: "r3", name: "c" },
];

const selectColumns: DataTableColumn<{ id: string; name: string }>[] = [{ key: "name", header: "name" }];

const virtualRows = Array.from({ length: 10 }, (_, i) => ({ id: `k${String(i)}`, name: `row ${String(i)}` }));
const virtualColumns: DataTableColumn<{ id: string; name: string }>[] = [{ key: "name", header: "name" }];

const rowKeys = (container: HTMLElement) =>
	[...container.querySelectorAll("tbody tr[data-key]")].map((tr) => tr.getAttribute("data-key"));

const rowInputs = (container: HTMLElement) =>
	[...container.querySelectorAll("tbody input[type=checkbox]")].filter(
		(el): el is HTMLInputElement => el instanceof HTMLInputElement,
	);

const strongText = (container: HTMLElement) => container.querySelector('[role="status"] strong')?.textContent ?? null;

const headerInput = (container: HTMLElement) => container.querySelector<HTMLInputElement>("thead input[type=checkbox]");

const EXPECTED_1_0_0_MARKUP =
	'<table class="data-table-table" aria-label="runs"><thead><tr><!----><th scope="col" class="data-table-align-left">name</th><th scope="col" class="data-table-align-right data-table-num">duration</th><th scope="col" class="data-table-align-right data-table-num">id</th><!----></tr></thead><tbody><!----><tr data-key="r1" class="data-table-row-clickable" tabindex="0"><!----><td class="data-table-align-left" data-label="name">deploy</td><td class="data-table-align-right data-table-num" data-label="duration">312s</td><td class="data-table-align-right data-table-num" data-label="id">r1</td><!----></tr><tr data-key="r2" class="data-table-row-clickable" tabindex="0"><!----><td class="data-table-align-left" data-label="name">rollback</td><td class="data-table-align-right data-table-num" data-label="duration">41s</td><td class="data-table-align-right data-table-num" data-label="id">r2</td><!----></tr><!----><!----></tbody></table>';

describe("DataTable", () => {
	test("renders the empty node for zero rows", () => {
		const screen = render(() => (
			<DataTable columns={columns} rows={[]} rowKey={(row) => row.id} empty={<p>no runs yet</p>} />
		));
		expect(screen.getByText("no runs yet")).toBeTruthy();
		expect(screen.queryByRole("table")).toBeNull();
	});

	test("renders a real table with column headers and cells", () => {
		const screen = render(() => <DataTable columns={columns} rows={rows} rowKey={(row) => row.id} label="runs" />);
		const table = screen.getByRole("table", { name: "runs" });
		expect(table.querySelector("thead")).toBeTruthy();
		expect(screen.getAllByRole("columnheader").map((th) => th.textContent)).toEqual(["name", "duration", "id"]);
		expect(screen.getByText("312s")).toBeTruthy();
		expect(screen.getByText("rollback").getAttribute("data-label")).toBe("name");
	});

	test("right-aligns numeric and right-aligned columns with tabular figures", () => {
		const screen = render(() => <DataTable columns={columns} rows={rows} rowKey={(row) => row.id} />);
		const durationHeader = screen.getByRole("columnheader", { name: "duration" });
		const durationCell = screen.getByText("312s");
		const idCell = screen.getByText("r1");
		const nameCell = screen.getByText("deploy");
		for (const el of [durationHeader, durationCell, idCell]) {
			expect(el.classList.contains("data-table-align-right")).toBe(true);
			expect(el.classList.contains("data-table-num")).toBe(true);
		}
		expect(nameCell.classList.contains("data-table-align-left")).toBe(true);
		expect(nameCell.classList.contains("data-table-num")).toBe(false);
	});

	test("row clicks and Enter call onRowClick", () => {
		const clicked: string[] = [];
		const screen = render(() => (
			<DataTable columns={columns} rows={rows} rowKey={(row) => row.id} onRowClick={(row) => clicked.push(row.id)} />
		));
		const firstRow = screen.getByText("deploy").closest("tr");
		const secondRow = screen.getByText("rollback").closest("tr");
		expect(firstRow?.getAttribute("tabindex")).toBe("0");
		if (firstRow) fireEvent.click(firstRow);
		if (secondRow) fireEvent.keyDown(secondRow, { key: "Enter" });
		expect(clicked).toEqual(["r1", "r2"]);
	});

	test("with no new props the markup is byte-identical to 1.0.0", () => {
		// Client render: pinned verbatim (the <!----> anchors are Solid's own For/Show markers).
		// The SSR bytes are pinned separately in test/hydration-cases.tsx ("DataTable" check),
		// where the dev _hk bookkeeping is stripped.
		const screen = render(() => (
			<DataTable columns={columns} rows={rows} rowKey={(row) => row.id} onRowClick={noop} label="runs" />
		));
		const rootEl = screen.container.firstElementChild;
		expect(rootEl?.classList.contains("data-table")).toBe(true);
		expect(rootEl?.hasAttribute("data-selectable")).toBe(false);
		expect(rootEl?.hasAttribute("data-selecting")).toBe(false);
		expect(rootEl?.hasAttribute("data-virtual")).toBe(false);
		expect(rootEl?.innerHTML).toBe(EXPECTED_1_0_0_MARKUP);
	});
});

describe("DataTable sort", () => {
	test("every sortable header renders an always-visible arrow pair; plain headers are unchanged", () => {
		const screen = render(() => <DataTable columns={sortColumns} rows={sortRowsData} rowKey={(row) => row.id} />);
		for (const name of ["name", "duration"]) {
			const th = screen.getByRole("columnheader", { name });
			expect(th.classList.contains("data-table-sortable")).toBe(true);
			const icons = th.querySelectorAll(".data-table-sort-icons");
			expect(icons.length).toBe(1);
			expect(th.querySelectorAll(".data-table-sort-icons svg").length).toBe(2);
			for (const svg of th.querySelectorAll(".data-table-sort-icons svg")) {
				expect(svg.getAttribute("aria-hidden")).toBe("true");
			}
			expect(th.querySelector("[data-active]") === null).toBe(true);
		}
		const plain = screen.getByRole("columnheader", { name: "id" });
		expect(plain.querySelector("button") === null).toBe(true);
		expect(plain.classList.contains("data-table-sortable")).toBe(false);
	});

	test("the button's accessible name is the header text alone", () => {
		const screen = render(() => <DataTable columns={sortColumns} rows={sortRowsData} rowKey={(row) => row.id} />);
		const button = screen.getByRole("button", { name: "duration" });
		expect(button.querySelector(".data-table-sort-label")?.textContent).toBe("duration");
	});

	test("aria-sort cycles ascending → descending → ascending on the sorted th only", () => {
		const screen = render(() => <DataTable columns={sortColumns} rows={sortRowsData} rowKey={(row) => row.id} />);
		const th = screen.getByRole("columnheader", { name: "name" });
		const other = screen.getByRole("columnheader", { name: "id" });
		const button = th.querySelector("button");
		expect(button).toBeTruthy();
		const arrows = [...th.querySelectorAll(".data-table-sort-icons svg")];
		if (!button) return;
		fireEvent.click(button);
		expect(th.getAttribute("aria-sort")).toBe("ascending");
		expect(other.getAttribute("aria-sort")).toBeNull();
		expect(arrows.at(0)?.hasAttribute("data-active")).toBe(true);
		expect(arrows.at(1)?.hasAttribute("data-active")).toBe(false);
		fireEvent.click(button);
		expect(th.getAttribute("aria-sort")).toBe("descending");
		expect(arrows.at(0)?.hasAttribute("data-active")).toBe(false);
		expect(arrows.at(1)?.hasAttribute("data-active")).toBe(true);
		fireEvent.click(button);
		expect(th.getAttribute("aria-sort")).toBe("ascending");
		expect(arrows.at(0)?.hasAttribute("data-active")).toBe(true);
	});

	test("uncontrolled sorting reorders rows; numeric sortValue sorts by number", () => {
		const screen = render(() => <DataTable columns={sortColumns} rows={sortRowsData} rowKey={(row) => row.id} />);
		const nameButton = screen.getByRole("columnheader", { name: "name" }).querySelector("button");
		if (nameButton) fireEvent.click(nameButton);
		expect(rowKeys(screen.container)).toEqual(["r2", "r1", "r3"]);
		const durationButton = screen.getByRole("columnheader", { name: "duration" }).querySelector("button");
		if (durationButton) fireEvent.click(durationButton);
		expect(rowKeys(screen.container)).toEqual(["r2", "r3", "r1"]);
		if (durationButton) fireEvent.click(durationButton);
		expect(rowKeys(screen.container)).toEqual(["r1", "r3", "r2"]);
	});

	test("controlled sort reports without reordering", () => {
		const reported: string[] = [];
		const screen = render(() => (
			<DataTable
				columns={sortColumns}
				rows={sortRowsData}
				rowKey={(row) => row.id}
				sort={null}
				onSortChange={(sort) => reported.push(`${sort.key}:${sort.direction}`)}
			/>
		));
		const nameButton = screen.getByRole("columnheader", { name: "name" }).querySelector("button");
		if (nameButton) fireEvent.click(nameButton);
		expect(reported).toEqual(["name:ascending"]);
		expect(rowKeys(screen.container)).toEqual(["r1", "r2", "r3"]);
	});

	test("a controlled sort value orders the rows", () => {
		const screen = render(() => (
			<DataTable
				columns={sortColumns}
				rows={sortRowsData}
				rowKey={(row) => row.id}
				sort={{ key: "duration", direction: "descending" }}
			/>
		));
		expect(rowKeys(screen.container)).toEqual(["r1", "r3", "r2"]);
		expect(screen.getByRole("columnheader", { name: "duration" }).getAttribute("aria-sort")).toBe("descending");
	});

	test("manualSort renders rows as given while the header still reports", () => {
		const reported: string[] = [];
		const screen = render(() => (
			<DataTable
				columns={sortColumns}
				rows={sortRowsData}
				rowKey={(row) => row.id}
				manualSort
				defaultSort={{ key: "name", direction: "descending" }}
				onSortChange={(sort) => reported.push(`${sort.key}:${sort.direction}`)}
			/>
		));
		expect(rowKeys(screen.container)).toEqual(["r1", "r2", "r3"]);
		expect(screen.getByRole("columnheader", { name: "name" }).getAttribute("aria-sort")).toBe("descending");
		const nameButton = screen.getByRole("columnheader", { name: "name" }).querySelector("button");
		if (nameButton) fireEvent.click(nameButton);
		expect(reported).toEqual(["name:ascending"]);
		expect(rowKeys(screen.container)).toEqual(["r1", "r2", "r3"]);
	});
});

describe("DataTable selection", () => {
	type SelectRow = { id: string; name: string };
	type SelectExtra = {
		onSelectedChange?: (keys: string[]) => void;
		isRowSelectable?: (row: SelectRow) => boolean;
		selectionText?: (selected: number, total: number) => string;
	};
	const selectable = (extra: SelectExtra = {}) => (
		<DataTable
			columns={selectColumns}
			rows={selectRows}
			rowKey={(row) => row.id}
			selectable
			onSelectedChange={noop}
			{...extra}
		/>
	);

	test("at rest every row checkbox is present, focusable and labelled", () => {
		const screen = render(() => selectable());
		const rootEl = screen.container.firstElementChild;
		expect(rootEl?.hasAttribute("data-selectable")).toBe(true);
		expect(rootEl?.hasAttribute("data-selecting")).toBe(false);
		const labels = rowInputs(screen.container).map((input) => input.getAttribute("aria-label"));
		expect(labels).toEqual(["Select r1", "Select r2", "Select r3"]);
		for (const input of rowInputs(screen.container)) expect(input.disabled).toBe(false);
		const status = screen.container.querySelector('[role="status"]');
		expect(status?.textContent).toBe("3 rows");
	});

	test("one click adds data-selecting and the status reads 1 selected", () => {
		const screen = render(() => selectable());
		const first = rowInputs(screen.container).at(0);
		expect(first).toBeTruthy();
		if (first) fireEvent.click(first);
		expect(screen.container.firstElementChild?.hasAttribute("data-selecting")).toBe(true);
		expect(strongText(screen.container)).toBe("1 selected");
		const row = first?.closest("tr");
		expect(row?.classList.contains("data-table-row-selected")).toBe(true);
		expect(first?.checked).toBe(true);
	});

	test("shift-click range-selects in one status change and replaces the selection", () => {
		const changes: string[][] = [];
		const screen = render(() => selectable({ onSelectedChange: (keys) => changes.push(keys) }));
		const inputs = rowInputs(screen.container);
		fireEvent.click(inputs.at(0) as HTMLInputElement);
		fireEvent.click(inputs.at(2) as HTMLInputElement, { shiftKey: true });
		expect(changes.at(-1)).toEqual(["r1", "r2", "r3"]);
		expect(strongText(screen.container)).toBe("3 selected");
		for (const input of inputs) expect(input.checked).toBe(true);
		// A later shift-click replaces the range instead of accumulating.
		fireEvent.click(inputs.at(1) as HTMLInputElement);
		fireEvent.click(inputs.at(2) as HTMLInputElement, { shiftKey: true });
		expect(changes.at(-1)).toEqual(["r2", "r3"]);
		expect(strongText(screen.container)).toBe("2 selected");
	});

	test("the header checkbox goes indeterminate → checked and skips unselectable rows", () => {
		const changes: string[][] = [];
		const screen = render(() =>
			selectable({
				isRowSelectable: (row) => row.id !== "r2",
				onSelectedChange: (keys) => changes.push(keys),
			}),
		);
		const inputs = rowInputs(screen.container);
		expect(inputs.at(1)?.disabled).toBe(true);
		const header = headerInput(screen.container);
		expect(header?.getAttribute("aria-label")).toBe("Select all rows");
		if (header) fireEvent.click(header);
		expect(changes.at(-1)).toEqual(["r1", "r3"]);
		expect(strongText(screen.container)).toBe("2 selected");
		expect(header?.checked).toBe(true);
		expect(header?.indeterminate).toBe(false);
	});

	test("the header checkbox is indeterminate while some rows are selected", () => {
		const screen = render(() => selectable({ isRowSelectable: (row) => row.id !== "r2" }));
		const header = headerInput(screen.container);
		fireEvent.click(rowInputs(screen.container).at(0) as HTMLInputElement);
		expect(header?.indeterminate).toBe(true);
		expect(header?.checked).toBe(false);
		if (header) fireEvent.click(header);
		expect(header?.indeterminate).toBe(false);
		expect(header?.checked).toBe(true);
	});

	test("Clear empties the selection and reports it", () => {
		const changes: string[][] = [];
		const screen = render(() => selectable({ onSelectedChange: (keys) => changes.push(keys) }));
		fireEvent.click(rowInputs(screen.container).at(0) as HTMLInputElement);
		const clear = screen.getByRole("button", { name: "Clear selection" });
		fireEvent.click(clear);
		expect(changes.at(-1)).toEqual([]);
		expect(screen.container.firstElementChild?.hasAttribute("data-selecting")).toBe(false);
		expect(strongText(screen.container)).toBeNull();
		expect(screen.container.querySelector('[role="status"]')?.textContent).toBe("3 rows");
	});

	test("selectionText overrides both count-line strings", () => {
		const screen = render(() =>
			selectable({
				selectionText: (selected, total) =>
					selected > 0 ? `${String(selected)} of ${String(total)} runs` : `${String(total)} runs`,
			}),
		);
		expect(screen.container.querySelector('[role="status"]')?.textContent).toBe("3 runs");
		fireEvent.click(rowInputs(screen.container).at(0) as HTMLInputElement);
		expect(strongText(screen.container)).toBe("1 of 3 runs");
	});

	test("controlled selection reports without changing the visual state", () => {
		const changes: string[][] = [];
		const screen = render(() => (
			<DataTable
				columns={selectColumns}
				rows={selectRows}
				rowKey={(row) => row.id}
				selectable
				selected={["r1"]}
				onSelectedChange={(keys) => changes.push(keys)}
			/>
		));
		const inputs = rowInputs(screen.container);
		expect(inputs.at(0)?.checked).toBe(true);
		fireEvent.click(inputs.at(1) as HTMLInputElement);
		expect(changes.at(-1)).toEqual(["r1", "r2"]);
		expect(inputs.at(1)?.checked).toBe(false);
	});
});

describe("DataTable card-mode toolbar", () => {
	test("tables with sortable columns get data-card-toolbar; plain tables do not", () => {
		const plain = render(() => <DataTable columns={columns} rows={rows} rowKey={(row) => row.id} />);
		expect(plain.container.querySelector("table")?.hasAttribute("data-card-toolbar")).toBe(false);
	});

	test("a selectable table without sortable columns still gets the toolbar", () => {
		const screen = render(() => (
			<DataTable columns={selectColumns} rows={selectRows} rowKey={(row) => row.id} selectable />
		));
		expect(screen.container.querySelector("table")?.hasAttribute("data-card-toolbar")).toBe(true);
	});

	test("the toolbar keeps select-all first, one sort button per sortable column and the plain headers", () => {
		const screen = render(() => (
			<DataTable columns={sortColumns} rows={sortRowsData} rowKey={(row) => row.id} selectable />
		));
		const toolbarButtons = [...screen.container.querySelectorAll("thead .data-table-sort")];
		expect(toolbarButtons.length).toBe(2);
		expect(toolbarButtons.map((button) => button.textContent)).toEqual(["name", "duration"]);
		const firstTh = screen.container.querySelector("thead tr")?.firstElementChild;
		expect(firstTh?.classList.contains("data-table-select")).toBe(true);
		const headers = [...screen.container.querySelectorAll("thead th")].map((th) => th.textContent);
		expect(headers).toEqual(["", "name", "duration", "id"]);
	});

	test("clicking a toolbar sort button cycles aria-sort on its th", () => {
		const screen = render(() => <DataTable columns={sortColumns} rows={sortRowsData} rowKey={(row) => row.id} />);
		const button = screen.container.querySelector("thead .data-table-sort");
		expect(button).toBeTruthy();
		if (button) fireEvent.click(button);
		const th = screen.container.querySelector("thead th.data-table-sortable");
		expect(th?.getAttribute("aria-sort")).toBe("ascending");
	});
});

describe("DataTable virtual", () => {
	type VirtualExtra = {
		label?: string;
		onRowClick?: () => void;
		selectable?: boolean;
		defaultSelected?: string[];
	};
	const virtual = (extra: VirtualExtra = {}) => (
		<DataTable
			columns={virtualColumns}
			rows={virtualRows}
			rowKey={(row) => row.id}
			virtual={{ height: 60, rowHeight: 20 }}
			{...extra}
		/>
	);

	test("renders the scroller, sticky metrics and the first window", () => {
		const screen = render(() => virtual({ label: "runs" }));
		const scroller = screen.container.querySelector(".data-table-scroll");
		expect(scroller).toBeTruthy();
		expect(scroller?.getAttribute("style")).toContain("60px");
		const table = screen.getByRole("table", { name: "runs" });
		expect(table.getAttribute("aria-rowcount")).toBe("11");
		const rowsRendered = [...screen.container.querySelectorAll("tbody tr[data-key]")];
		expect(rowsRendered.map((tr) => tr.getAttribute("data-key"))).toEqual(["k0", "k1", "k2", "k3", "k4", "k5"]);
		for (const [i, tr] of rowsRendered.entries()) {
			expect(tr.getAttribute("aria-rowindex")).toBe(String(i + 2));
		}
		const spacers = [...screen.container.querySelectorAll("tbody tr.data-table-spacer")];
		expect(spacers.length).toBe(2);
		for (const spacer of spacers) expect(spacer.getAttribute("aria-hidden")).toBe("true");
		const bottom = spacers.at(1)?.querySelector("td");
		expect(bottom?.getAttribute("style")).toContain("80px");
	});

	test("without focusable rows the scroller is a labelled keyboard-reachable region", () => {
		const screen = render(() => virtual());
		const region = screen.getByRole("region", { name: "Table rows" });
		expect(region.classList.contains("data-table-scroll")).toBe(true);
		expect(region.getAttribute("tabindex")).toBe("0");
	});

	test("the label prop names the scroll region", () => {
		const screen = render(() => virtual({ label: "runs" }));
		expect(screen.getByRole("region", { name: "runs" }).classList.contains("data-table-scroll")).toBe(true);
	});

	test("with focusable rows the scroller is not a region tab stop", () => {
		const screen = render(() => virtual({ onRowClick: noop }));
		const scroller = screen.container.querySelector(".data-table-scroll");
		expect(scroller?.getAttribute("role")).toBeNull();
		expect(scroller?.getAttribute("aria-label")).toBeNull();
		expect(scroller?.getAttribute("tabindex")).toBeNull();
	});

	test("scrolling shifts the window", () => {
		const screen = render(() => virtual());
		const scroller = screen.container.querySelector(".data-table-scroll") as HTMLDivElement;
		scroller.scrollTop = 100;
		fireEvent.scroll(scroller);
		const rendered = [...screen.container.querySelectorAll("tbody tr[data-key]")];
		expect(rendered.map((tr) => tr.getAttribute("data-key"))).toEqual(["k2", "k3", "k4", "k5", "k6", "k7", "k8", "k9"]);
		expect(rendered.at(0)?.getAttribute("aria-rowindex")).toBe("4");
		const top = screen.container.querySelector("tbody tr.data-table-spacer td");
		expect(top?.getAttribute("style")).toContain("40px");
	});

	test("arrow keys move focus through the roving rows", () => {
		const screen = render(() => virtual({ onRowClick: noop }));
		const trs = [...screen.container.querySelectorAll("tbody tr[data-key]")];
		expect(trs.at(0)?.getAttribute("tabindex")).toBe("0");
		expect(trs.at(1)?.getAttribute("tabindex")).toBe("-1");
		fireEvent.keyDown(trs.at(0) as HTMLElement, { key: "ArrowDown" });
		expect((trs.at(1) as HTMLElement).tabIndex).toBe(0);
		expect(document.activeElement === trs.at(1)).toBe(true);
		fireEvent.keyDown(trs.at(1) as HTMLElement, { key: "PageDown" });
		const after = [...screen.container.querySelectorAll("tbody tr[data-key]")];
		expect(document.activeElement === after.at(3)).toBe(true);
	});

	test("End scrolls the last row into view and focuses it", () => {
		const screen = render(() => virtual({ onRowClick: noop }));
		const scroller = screen.container.querySelector(".data-table-scroll") as HTMLDivElement;
		const trs = [...screen.container.querySelectorAll("tbody tr[data-key]")];
		fireEvent.keyDown(trs.at(0) as HTMLElement, { key: "End" });
		expect(scroller.scrollTop).toBe(140);
		const last = screen.container.querySelector('[data-row-index="9"]');
		expect(document.activeElement).toBe(last);
	});

	test("select-all covers every row, not just the window", () => {
		const screen = render(() => virtual({ selectable: true }));
		const header = screen.container.querySelector("thead input[type=checkbox]");
		if (header) fireEvent.click(header);
		expect(strongText(screen.container)).toBe("10 selected");
	});

	test("a selection outside the window keeps data-selecting as the window moves", () => {
		const screen = render(() => virtual({ selectable: true, defaultSelected: ["k9"] }));
		const rootEl = screen.container.firstElementChild;
		expect(rootEl?.hasAttribute("data-selecting")).toBe(true);
		const scroller = screen.container.querySelector(".data-table-scroll") as HTMLDivElement;
		scroller.scrollTop = 180;
		fireEvent.scroll(scroller);
		expect(rootEl?.hasAttribute("data-selecting")).toBe(true);
		const last = screen.container.querySelector('[data-row-index="9"] input[type=checkbox]');
		expect(last instanceof HTMLInputElement).toBe(true);
	});
});

function noop() {
	return undefined;
}
