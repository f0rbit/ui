import { createSignal } from "solid-js";
import { Button, Collapsible } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function CollapsibleDemo() {
	const [open, setOpen] = createSignal(false);

	return (
		<DemoContainer title="Collapsible">
			<div class="demo-section">
				<h4>basic (uncontrolled)</h4>
				<Collapsible trigger="click to expand">
					<p>This content is hidden by default and can be revealed by clicking the trigger.</p>
				</Collapsible>
			</div>

			<div class="demo-section">
				<h4>default open</h4>
				<Collapsible trigger="already expanded" defaultOpen>
					<p>This content is visible by default because defaultOpen is set to true.</p>
				</Collapsible>
			</div>

			<div class="demo-section">
				<h4>controlled</h4>
				<div class="cluster">
					<Button variant="secondary" size="sm" onClick={() => setOpen(!open())}>
						{open() ? "close" : "open"} externally
					</Button>
				</div>
				<Collapsible trigger="controlled collapsible" open={open()} onOpenChange={setOpen}>
					<p>This collapsible is controlled by external state. Use the button above to toggle it.</p>
				</Collapsible>
			</div>
		</DemoContainer>
	);
}
