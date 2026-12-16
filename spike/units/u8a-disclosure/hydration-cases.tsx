/**
 * U8a disclosure hydration cases (`--entry spike/units/u8a-disclosure/entry.tsx
 * --cases spike/units/u8a-disclosure/hydration-cases.tsx`). The unit's cases and
 * checks copied verbatim from test/hydration-cases.tsx; imports the unit's spike
 * barrel plus already-ported components (Badge), not src/index. Task 1.3 merges
 * these back into test/hydration-cases.tsx. The Collapsible and Timeline cases are
 * additions for this unit's conditional rendering (closed items render no children
 * on the server; the timeline body is `hidden`, not absent).
 */
import type { JSX } from "@solidjs/web";
import { Badge } from "../../../src/components/badge";
import { Accordion, AccordionItem, Collapsible, Step, Stepper, Timeline } from "./entry";

export const cases: Record<string, () => JSX.Element> = {
	Accordion: () => (
		<Accordion type="single" defaultValue="a">
			<AccordionItem value="a" trigger="item a">
				<p>content a</p>
			</AccordionItem>
			<AccordionItem value="b" trigger="item b">
				<p>content b</p>
			</AccordionItem>
		</Accordion>
	),
	// Open item + heading wrapper: the open path through Collapsible's `<Show when={isOpen()}>`.
	"Collapsible (open)": () => (
		<Collapsible trigger="more" headingLevel={3} defaultOpen>
			hidden
		</Collapsible>
	),
	Stepper: () => (
		<Stepper>
			<Step title="one" icon={<i>1</i>}>
				<span>body</span>
			</Step>
			<Step title="two" status="current" icon={<i>2</i>} />
		</Stepper>
	),
	// A slot passed to a branch that doesn't render must not be built: the server would spend a
	// hydration key on JSX the client never claims.
	"Step (completed, icon unused)": () => (
		<Stepper>
			<Step title="done" status="completed" icon={<Badge>1</Badge>} />
			<Step title="next" status="current" icon={<Badge>2</Badge>} />
		</Stepper>
	),
	"Timeline (expandable body)": () => (
		<Timeline items={[{ id: 1, title: "gate verdict", children: <span>approved by you</span> }]} />
	),
};

/** Assertions on the parsed server markup and on the hydrated DOM (`test/hydration.ts`). */
export const checks: Partial<Record<string, (root: Element, phase: "server" | "hydrated") => string[]>> = {
	Accordion: (root) => {
		const trigger = root.querySelector(".collapsible-trigger");
		if (!trigger) return ["missing collapsible trigger"];
		const content = root.querySelector(".collapsible-content");
		if (!content) return ["missing collapsible content"];
		return [
			trigger.textContent.includes("item a") ? "" : "trigger label lost",
			content.textContent.includes("content a") ? "" : "open item's content missing",
		].filter(Boolean);
	},
	"Collapsible (open)": (root) => {
		const trigger = root.querySelector(".collapsible-trigger");
		if (!trigger) return ["missing collapsible trigger"];
		const heading = root.querySelector("h3.collapsible-heading");
		const content = root.querySelector(".collapsible-content");
		return [
			heading === null ? "missing h3 heading wrapper" : "",
			content?.textContent.includes("hidden") ? "" : "open item's content missing",
			trigger.getAttribute("aria-expanded") === "true" ? "" : "trigger not aria-expanded",
		].filter(Boolean);
	},
	"Timeline (expandable body)": (root) => {
		const body = root.querySelector(".timeline-body");
		if (!body) return ["missing timeline body"];
		return [
			body.textContent === "approved by you" ? "" : "timeline body content lost on hydration",
			body.hidden ? "" : "closed timeline body is not hidden",
		].filter(Boolean);
	},
};
