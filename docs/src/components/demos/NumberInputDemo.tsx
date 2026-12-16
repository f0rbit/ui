import { createSignal } from "solid-js";
import { FormField, NumberInput } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function NumberInputDemo() {
	const [replicas, setReplicas] = createSignal<number | null>(2);
	const [warn, setWarn] = createSignal<number | null>(3);
	const [share, setShare] = createSignal<number | null>(null);
	const [quota, setQuota] = createSignal<number | null>(1);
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
				<div class="stack stack-sm" style="max-width: 320px">
					<NumberInput label="quota" min={0} max={12} value={quota()} onChange={setQuota} hideLabel />
				</div>
			</div>
		</DemoContainer>
	);
}

export default NumberInputDemo;
