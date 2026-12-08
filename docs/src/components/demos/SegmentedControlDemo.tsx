import { createSignal } from "solid-js";
import { SegmentedControl } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function SegmentedControlDemo() {
	const [value, setValue] = createSignal("day");
	return (
		<DemoContainer title="SegmentedControl">
			<div class="demo-section">
				<h4>Radiogroup</h4>
				<SegmentedControl
					label="Range"
					value={value()}
					onChange={setValue}
					items={[{ value: "day" }, { value: "week" }, { value: "month", count: 3 }]}
				/>
			</div>

			<div class="demo-section">
				<h4>Small, with a disabled item</h4>
				<SegmentedControl
					size="sm"
					label="View"
					value="list"
					items={[{ value: "list" }, { value: "board" }, { value: "graph", disabled: true }]}
				/>
			</div>
		</DemoContainer>
	);
}
