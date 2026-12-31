import { createSignal } from "solid-js";
import { SegmentedControl } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function SegmentedControlDemo() {
	const [value, setValue] = createSignal("day");
	return (
		<DemoContainer title="SegmentedControl">
			<div class="demo-section">
				<h4>radiogroup</h4>
				<SegmentedControl
					label="range"
					value={value()}
					onChange={setValue}
					items={[{ value: "day" }, { value: "week" }, { value: "month", count: 3 }]}
				/>
			</div>

			<div class="demo-section">
				<h4>
					links (every item has an href)
					{/* Targets for the demo's links */}
					<span id="runs" />
					<span id="approvals" />
					<span id="dashboard" />
				</h4>
				<p class="demo-hint">Renders a nav of links with aria-current, so tabs deep-link and work without JavaScript.</p>
				<SegmentedControl
					label="pipeline sections"
					value="runs"
					items={[
						{ value: "runs", href: "#runs", count: 12, attrs: { "data-testid": "section-runs" } },
						{ value: "approvals", href: "#approvals", count: 2, attrs: { "data-testid": "section-approvals" } },
						{ value: "dashboard", href: "#dashboard", attrs: { "data-testid": "section-dashboard" } },
					]}
				/>
			</div>

			<div class="demo-section">
				<h4>small, with a disabled item</h4>
				<SegmentedControl
					size="sm"
					label="view"
					value="list"
					items={[{ value: "list" }, { value: "board" }, { value: "graph", disabled: true }]}
				/>
			</div>
		</DemoContainer>
	);
}

export default SegmentedControlDemo;
