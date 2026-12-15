import { createSignal } from "solid-js";
import { Accordion, AccordionItem } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function AccordionDemo() {
	const [value, setValue] = createSignal<string | null>("deploy");

	return (
		<DemoContainer title="Accordion">
			<div class="demo-section">
				<h4>single</h4>
				<Accordion type="single" collapsible>
					<AccordionItem value="deploy" trigger="deploy">
						<p>Rolls out a version set to staging, then production.</p>
					</AccordionItem>
					<AccordionItem value="rollback" trigger="rollback">
						<p>Deploys the previous version set at 100%.</p>
					</AccordionItem>
					<AccordionItem value="secrets" trigger="secrets" disabled>
						<p>Managed in the vault; not editable here.</p>
					</AccordionItem>
				</Accordion>
			</div>

			<div class="demo-section">
				<h4>multiple</h4>
				<Accordion type="multiple" defaultValue={["a", "b"]}>
					<AccordionItem value="a" trigger="metrics">
						<p>Latency, error rate and request count per version.</p>
					</AccordionItem>
					<AccordionItem value="b" trigger="logs">
						<p>Structured events from every stage of the run.</p>
					</AccordionItem>
					<AccordionItem value="c" trigger="traces">
						<p>Span trees for upstream calls.</p>
					</AccordionItem>
				</Accordion>
			</div>

			<div class="demo-section">
				<h4>controlled</h4>
				<Accordion type="single" value={value()} onValueChange={setValue}>
					<AccordionItem value="deploy" trigger="deploy">
						<p>Controlled from external state.</p>
					</AccordionItem>
					<AccordionItem value="rollback" trigger="rollback">
						<p>Only one of the two can be open at a time.</p>
					</AccordionItem>
				</Accordion>
			</div>
		</DemoContainer>
	);
}
