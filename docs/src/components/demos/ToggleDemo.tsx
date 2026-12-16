import { createSignal } from "solid-js";
import { Toggle } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ToggleDemo() {
	const [enabled, setEnabled] = createSignal(false);

	return (
		<DemoContainer title="Toggle">
			<div class="demo-section">
				<h4>basic toggle</h4>
				<div class="stack stack-sm">
					<Toggle checked={enabled()} onChange={() => setEnabled(!enabled())} />
					<p class="demo-hint">Status: {enabled() ? "On" : "Off"}</p>
				</div>
			</div>

			<div class="demo-section">
				<h4>with label</h4>
				<div class="stack stack-sm">
					<Toggle label="dark mode" />
					<Toggle label="auto-save" checked />
				</div>
			</div>

			<div class="demo-section">
				<h4>with label + description</h4>
				<div class="stack stack-sm">
					<Toggle
						label="push notifications"
						description="Receive alerts when someone mentions you"
					/>
					<Toggle
						label="two-factor authentication"
						description="Add an extra layer of security to your account"
						checked
					/>
				</div>
			</div>

			<div class="demo-section">
				<h4>small size</h4>
				<div class="stack stack-sm">
					<Toggle size="sm" label="compact toggle" />
					<Toggle size="sm" label="another small one" checked />
				</div>
			</div>

			<div class="demo-section">
				<h4>disabled state</h4>
				<div class="stack stack-sm">
					<Toggle label="disabled off" disabled />
					<Toggle label="disabled on" disabled checked />
				</div>
			</div>
		</DemoContainer>
	);
}

export default ToggleDemo;
