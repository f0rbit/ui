import { createSignal } from "solid-js";
import { DataTable, Badge, type DataTableColumn } from "@f0rbit/ui";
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

export function DataTableDemo() {
	const [picked, setPicked] = createSignal<string | null>(null);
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
		</DemoContainer>
	);
}
