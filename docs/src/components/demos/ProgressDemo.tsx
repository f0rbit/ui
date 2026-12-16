import { Meter, Progress } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ProgressDemo() {
	return (
		<DemoContainer title="Progress">
			<div class="demo-section" id="progress-label-above-demo">
				<h4>determinate</h4>
				<div class="stack">
					<Progress value={62} max={100} label="deploy · devpad-pipelines" />
					<Progress value={0.62} label="fraction" />
					<Progress value={1} label="complete" />
				</div>
			</div>

			<div class="demo-section" id="progress-table-cell-demo">
				<h4>in a table cell</h4>
				<p class="demo-hint">
					hideLabel drops the header row — the label stays on the bar for screen readers, so the bar fits a table
					cell or dense row.
				</p>
				<div class="stack">
					<Progress value={0.4} label="wave2 rollout" hideLabel />
					<Progress indeterminate label="syncing" hideLabel />
				</div>
			</div>

			<div class="demo-section">
				<h4>tones</h4>
				<div class="stack">
					<Progress value={0.8} tone="success" label="healthy replicas" />
					<Progress value={0.8} tone="warning" label="quota" />
					<Progress value={0.8} tone="error" label="error budget" />
					<Progress value={0.8} tone="info" label="indexing" />
					<Progress value={0.8} tone="neutral" label="neutral" />
				</div>
			</div>

			<div class="demo-section" id="progress-stripes-demo">
				<h4>indeterminate</h4>
				<div class="stack">
					<Progress indeterminate label="uploading version-set artifacts" />
					<Progress indeterminate label="uploading" valueText="Working…" />
				</div>
			</div>

			<div class="demo-section">
				<h4>meter</h4>
				<div class="stack">
					<Meter value={84} min={0} max={100} low={50} high={80} optimum={100} label="score" />
					<Meter value={12} min={0} max={100} low={20} high={50} optimum={100} label="battery" />
					<Meter value={5} min={0} max={10} low={8} high={9} optimum={10} label="error budget" />
				</div>
			</div>
		</DemoContainer>
	);
}

export default ProgressDemo;

