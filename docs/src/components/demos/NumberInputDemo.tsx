import { createSignal } from "solid-js";
import { DataTable, FormField, NumberInput, type DataTableColumn } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

type Service = { name: string; replicas: number };

const services: Service[] = [
	{ name: "api", replicas: 3 },
	{ name: "worker", replicas: 2 },
];

export function NumberInputDemo() {
	const [replicas, setReplicas] = createSignal<number | null>(2);
	const [warn, setWarn] = createSignal<number | null>(3);
	const [share, setShare] = createSignal<number | null>(null);
	const [quota, setQuota] = createSignal<Record<string, number | null>>({ api: 2, worker: 4 });

	const columns: DataTableColumn<Service>[] = [
		{ key: "name", header: "service" },
		{ key: "replicas", header: "replicas", numeric: true },
		{
			key: "quota",
			header: "quota",
			render: (row) => (
				<NumberInput
					label={`quota for ${row.name}`}
					hideLabel
					min={0}
					max={12}
					value={quota()[row.name] ?? null}
					onChange={(value) => setQuota((current) => ({ ...current, [row.name]: value }))}
				/>
			),
		},
	];
	return (
		<DemoContainer title="NumberInput">
			<div class="demo-section" data-demo="steppers">
				<h4>trailing steppers</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<NumberInput label="replicas" min={0} max={12} value={replicas()} onChange={setReplicas} />
					<FormField label="warning threshold" error="the threshold must stay below the replica count">
						<NumberInput
							label="warning threshold"
							hideLabel
							min={0}
							max={10}
							value={warn()}
							onChange={setWarn}
							error
						/>
					</FormField>
					<NumberInput
						label="locked replicas"
						min={0}
						max={12}
						value={replicas()}
						onChange={setReplicas}
						disabled
					/>
				</div>
			</div>

			<div class="demo-section" data-demo="empty-float">
				<h4>null value, float step</h4>
				<p class="demo-hint">
					Arrows from an empty field go to min/max; clearing the field commits null; typed garbage reverts
					on blur; commits snap to the step grid.
				</p>
				<div class="stack stack-sm" style="max-width: 320px">
					<NumberInput label="allocation" min={0} max={1} step={0.05} value={share()} onChange={setShare} />
				</div>
			</div>

			<div class="demo-section" data-demo="dense">
				<h4>in a table cell</h4>
				<p class="demo-hint">
					hideLabel drops the caption; the label stays the accessible name, so the field fits a dense row.
				</p>
				<DataTable label="service quotas" rows={services} rowKey={(row) => row.name} columns={columns} />
			</div>
		</DemoContainer>
	);
}

export default NumberInputDemo;
