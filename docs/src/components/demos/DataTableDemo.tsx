import { DataTable, Badge } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function DataTableDemo() {
	const rows = [
		{ id: "run_7f3a", status: "deployed", duration: 132 },
		{ id: "run_6e21", status: "failed", duration: 48 },
		{ id: "run_5d10", status: "deployed", duration: 1204 },
	];
	return (
		<DemoContainer title="DataTable">
			<div class="demo-section">
				<DataTable
					label="Runs"
					rows={rows}
					rowKey={(row) => row.id}
					columns={[
						{ key: "id", header: "run" },
						{
							key: "status",
							header: "status",
							render: (row) => <Badge variant={row.status === "failed" ? "error" : "success"}>{row.status}</Badge>,
						},
						{ key: "duration", header: "seconds", numeric: true },
					]}
				/>
			</div>

			<div class="demo-section">
				<h4>Empty</h4>
				<DataTable label="Runs" rows={[]} rowKey={() => ""} columns={[{ key: "id", header: "run" }]} empty="No runs yet." />
			</div>
		</DemoContainer>
	);
}
