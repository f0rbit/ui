/**
 * U8a disclosure SSR smoke cases (`--entry spike/units/u8a-disclosure/entry.tsx
 * --cases spike/units/u8a-disclosure/ssr-cases.tsx`), keyed by export name in
 * entry.tsx. Copied verbatim from test/ssr-cases.tsx; imports the unit's spike
 * barrel, not src/index. Task 1.3 merges these back into test/ssr-cases.tsx.
 */
import type { JSX } from "@solidjs/web";
import { Accordion, AccordionItem, Collapsible, Step, Stepper, Timeline } from "./entry";

const noop = () => undefined;

export const cases: Partial<Record<string, () => JSX.Element>> = {
	Accordion: () => (
		<Accordion type="single" defaultValue="a">
			<AccordionItem value="a" trigger="Item A">
				Content A
			</AccordionItem>
			<AccordionItem value="b" trigger="Item B">
				Content B
			</AccordionItem>
		</Accordion>
	),
	AccordionItem: () => (
		<AccordionItem value="a" trigger="Item A">
			Content A
		</AccordionItem>
	),
	Collapsible: () => <Collapsible trigger="more">hidden</Collapsible>,
	Step: () => (
		<Stepper>
			<Step title="one" />
		</Stepper>
	),
	Stepper: () => (
		<Stepper>
			<Step title="one" status="completed" />
			<Step title="two" status="current" />
		</Stepper>
	),
	Timeline: () => <Timeline items={[{ id: 1, title: "deployed", tone: "success", meta: "2m" }]} />,
};
