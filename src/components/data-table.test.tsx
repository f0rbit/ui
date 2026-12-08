import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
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
});
