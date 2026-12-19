import { createSignal } from "solid-js";
import { DataTable, Badge, type DataTableColumn, type DataTableSort } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

type Run = { id: string; status: string; branch: string; duration: number };

const rows: Run[] = [
	{ id: "run_7f3a", status: "deployed", branch: "main", duration: 132 },
	{ id: "run_6e21", status: "failed", branch: "fix/auth-redirect", duration: 48 },
	{ id: "run_5d10", status: "deployed", branch: "main", duration: 1204 },
];

const columns: DataTableColumn<Run>[] = [
	{ key: "id", header: "run" },
	{
		key: "status",
		header: "status",
		render: (row) => <Badge variant={row.status === "failed" ? "error" : "success"}>{row.status}</Badge>,
	},
	{ key: "branch", header: "branch" },
	{ key: "duration", header: "seconds", numeric: true },
];

const statusBadge = (row: Run) => (
	<Badge variant={row.status === "failed" ? "error" : row.status === "running" ? "info" : "success"}>{row.status}</Badge>
);

// Mixed-case and accented names: sorting must be stable and locale-independent.
const trackedRows: Run[] = [
	{ id: "run_7f3a", status: "deployed", branch: "main", duration: 132 },
	{ id: "run_6e21", status: "failed", branch: "Fix/Auth-Redirect", duration: 48 },
	{ id: "run_5d10", status: "deployed", branch: "main", duration: 1204 },
	{ id: "run_4c99", status: "running", branch: "éclair-pipeline", duration: 87 },
	{ id: "run_3b82", status: "failed", branch: "chore/deps", duration: 615 },
	{ id: "run_2a71", status: "deployed", branch: "Main", duration: 402 },
];

const sortColumns: DataTableColumn<Run>[] = [
	{ key: "id", header: "run", sortable: true },
	{ key: "status", header: "status", render: statusBadge },
	{ key: "branch", header: "branch", sortable: true },
	{ key: "duration", header: "seconds", numeric: true, sortable: true },
];

const selectColumns: DataTableColumn<Run>[] = [
	{ key: "id", header: "run", sortable: true },
	{ key: "status", header: "status", render: statusBadge },
	{ key: "branch", header: "branch", sortable: true },
	{ key: "duration", header: "seconds", numeric: true, sortable: true },
];

/** The hint names the column the way the table does: by its header text. */
const sortHeaderOf = (key: string): string => {
	const header = sortColumns.find((column) => column.key === key)?.header;
	return typeof header === "string" ? header : key;
};

type VirtualRun = { id: string; stage: string; duration: number };

const STAGES = ["vault.messages", "corpus.upload", "pulse.emit", "devpad.build"] as const;

const generateRuns = (count: number): VirtualRun[] =>
	Array.from({ length: count }, (_, index) => ({
		id: `run_${String(index).padStart(4, "0")}`,
		stage: STAGES[index % STAGES.length] ?? "",
		duration: ((index * 137) % 900) + 40,
	}));

const virtualColumns: DataTableColumn<VirtualRun>[] = [
	{ key: "id", header: "run", width: "40%", sortable: true },
	{ key: "stage", header: "stage", width: "35%", sortable: true },
	{ key: "duration", header: "seconds", numeric: true, width: "25%", sortable: true },
];

export function DataTableDemo() {
	const [picked, setPicked] = createSignal<string | null>(null);
	const [sort, setSort] = createSignal<DataTableSort | null>(null);
	const virtualRows = generateRuns(10_000);
	return (
		<DemoContainer title="DataTable">
			<div class="demo-section">
				<h4>clickable rows (a table at 640px and wider)</h4>
				<DataTable label="runs" rows={rows} rowKey={(row) => row.id} columns={columns} onRowClick={(row) => setPicked(row.id)} />
				<p class="demo-hint">{picked() ? `opened ${picked() ?? ""}` : "Click a row, or focus it and press Enter."}</p>
			</div>

			<div class="demo-section">
				<h4>stacked (in a 360px container)</h4>
				<div style={{ "max-width": "360px" }}>
					<DataTable label="runs, stacked" rows={rows} rowKey={(row) => row.id} columns={columns} />
				</div>
			</div>

			<div class="demo-section">
				<h4>empty</h4>
				<DataTable label="runs, empty" rows={[]} rowKey={() => ""} columns={[{ key: "id", header: "run" }]} empty="No runs yet." />
			</div>

			<div class="demo-section" id="data-table-sort-demo">
				<h4>sortable headers</h4>
				<DataTable
					label="runs, sortable"
					rows={trackedRows}
					rowKey={(row) => row.id}
					columns={sortColumns}
					onSortChange={(next) => setSort(next)}
				/>
				<p class="demo-hint">
					{sort() ? `sorted by ${sortHeaderOf(sort()?.key ?? "")} (${sort()?.direction ?? ""})` : "Click a header to sort."}
				</p>
			</div>

			<div class="demo-section" id="data-table-select-demo">
				<h4>selectable rows</h4>
				<DataTable
					label="runs, selectable"
					rows={trackedRows}
					rowKey={(row) => row.id}
					columns={selectColumns}
					selectable
					selectionText={(selected, total) => (selected > 0 ? `${String(selected)} of ${String(total)} runs selected` : `${String(total)} runs`)}
				/>
			</div>

			<div class="demo-section" id="data-table-virtual-demo">
				<h4>virtual (10,000 rows)</h4>
				<DataTable
					label="runs, virtual"
					rows={virtualRows}
					rowKey={(row) => row.id}
					columns={virtualColumns}
					virtual={{ height: 320, rowHeight: 36 }}
					selectable
					selectionText={(selected, total) =>
						selected > 0 ? `${String(selected)} of ${String(total)} runs selected` : `${String(total)} runs`
					}
				/>
				<p class="demo-hint">10,000 rows in a 320px scroller; the header stays sticky. Sortable and selectable, like the demos above.</p>
			</div>
		</DemoContainer>
	);
}
