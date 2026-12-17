import { ProgressRing } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ProgressRingDemo() {
	return (
		<DemoContainer title="ProgressRing">
			<div class="demo-section">
				<h4>values and tones</h4>
				<div class="cluster">
					<ProgressRing value={0.25} label="25% complete" />
					<ProgressRing value={0.6} tone="accent" label="60% complete" />
					<ProgressRing value={0.8} tone="warning" label="80% of quota" />
					<ProgressRing value={1} label="complete" />
				</div>
			</div>

			<div class="demo-section">
				<h4>large, with centre content</h4>
				<ProgressRing value={7} max={10} size={48} tone="info" label="7 of 10 tasks">
					7/10
				</ProgressRing>
			</div>
		</DemoContainer>
	);
}

export default ProgressRingDemo;

