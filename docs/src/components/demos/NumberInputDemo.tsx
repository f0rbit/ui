import { createSignal } from "solid-js";
import { NumberInput } from "@f0rbit/ui";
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
					<NumberInput label="replicas" min={0} max={12} value={replicas()} onChange={setReplicas} />
					<NumberInput label="warning threshold" min={0} max={10} value={warn()} onChange={setWarn} error />
					<NumberInput label="locked replicas" min={0} max={12} value={replicas()} onChange={setReplicas} disabled />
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
		</DemoContainer>
	);
}
