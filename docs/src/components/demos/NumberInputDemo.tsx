import { createSignal } from "solid-js";
import { FormField, NumberInput } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function NumberInputDemo() {
	const [replicas, setReplicas] = createSignal<number | null>(2);
	const [warn, setWarn] = createSignal<number | null>(3);
	const [share, setShare] = createSignal<number | null>(null);
	return (
		<DemoContainer title="NumberInput">
			<div class="demo-section" data-demo="steppers">
				<h4>trailing steppers</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<FormField label="replicas">
						<NumberInput label="replicas" min={0} max={12} value={replicas()} onChange={setReplicas} />
					</FormField>
					<FormField label="warning threshold" error="the threshold must stay below the replica count">
						<NumberInput label="warning threshold" min={0} max={10} value={warn()} onChange={setWarn} error />
					</FormField>
					<FormField label="locked replicas">
						<NumberInput
							label="locked replicas"
							min={0}
							max={12}
							value={replicas()}
							onChange={setReplicas}
							disabled
						/>
					</FormField>
				</div>
			</div>

			<div class="demo-section" data-demo="empty-float">
				<h4>null value, float step</h4>
				<p class="demo-hint">
					Arrows from an empty field go to min/max; clearing the field commits null; typed garbage reverts
					on blur; commits snap to the step grid.
				</p>
				<div class="stack stack-sm" style="max-width: 320px">
					<FormField label="allocation">
						<NumberInput label="allocation" min={0} max={1} step={0.05} value={share()} onChange={setShare} />
					</FormField>
				</div>
			</div>
		</DemoContainer>
	);
}
