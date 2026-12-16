/**
 * U2 primitives hydration cases (`--entry spike/units/u2-primitives/entry.tsx
 * --cases spike/units/u2-primitives/hydration-cases.tsx`). The unit's cases and
 * checks copied verbatim from test/hydration-cases.tsx; imports the unit's spike
 * barrel plus already-ported components (Button), not src/index. Task 1.3
 * merges these back into test/hydration-cases.tsx.
 */
import type { JSX } from "@solidjs/web";
import { Button } from "../../../src/components/button";
import { Empty, KeyValue, KeyValueRow, Status, Toggle } from "./entry";

const noop = () => undefined;

export const cases: Record<string, () => JSX.Element> = {
	Toggle: () => <Toggle label="on" checked onChange={noop} />,
	Empty: () => (
		<Empty icon={<i>∅</i>} title="nothing">
			<Button variant="primary">create</Button>
		</Empty>
	),
	KeyValue: () => (
		<KeyValue>
			<KeyValueRow label={<span>status</span>} value={<b>ok</b>} />
		</KeyValue>
	),
	"Status (dot)": () => <Status state="pending" variant="dot" />,
};

const field = (root: Element, selector: string) => {
	const el = root.querySelector(selector);
	return el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || el instanceof HTMLInputElement
		? el
		: null;
};
const checkedIs =
	(selector: string, expected: boolean) =>
	(root: Element): string[] => {
		const el = field(root, selector);
		if (!(el instanceof HTMLInputElement)) return [`no ${selector}`];
		return el.checked === expected ? [] : [`${selector}.checked is ${String(el.checked)}`];
	};

/** Assertions on the parsed server markup and on the hydrated DOM (`test/hydration.ts`). */
export const checks: Partial<Record<string, (root: Element, phase: "server" | "hydrated") => string[]>> = {
	Toggle: checkedIs("input", true),
};
