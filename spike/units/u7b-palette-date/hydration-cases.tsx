/**
 * Hydration cases for the U7b palette + date unit (`--entry
 * spike/units/u7b-palette-date/entry.tsx --cases
 * spike/units/u7b-palette-date/hydration-cases.tsx`), with every case and check
 * from test/hydration-cases.tsx for the unit's exports. Copied verbatim apart
 * from the imports (unit barrel instead of src/index, `type JSX` from
 * @solidjs/web). CommandPalette has no hydration case upstream: its content
 * renders through a Modal Portal, which is client-only. Merges back into
 * test/hydration-cases.tsx in task 1.3.
 */
import type { JSX } from "@solidjs/web";
import { DatePicker } from "./entry";

const noop = () => undefined;

export const cases: Record<string, () => JSX.Element> = {
	DatePicker: () => <DatePicker label="release date" value="2026-12-18" today="2026-12-14" onChange={noop} />,
};

const field = (root: Element, selector: string) => {
	const el = root.querySelector(selector);
	return el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || el instanceof HTMLInputElement
		? el
		: null;
};
/**
 * The value a <select> shows on first paint, from the markup: the last `selected` option, else the
 * first option (HTML's rule). happy-dom's own `.value` after `innerHTML` is unreliable for selects
 * (it picks the wrong index), so the server phase reads the attributes.
 */
const firstPaintSelectValue = (select: HTMLSelectElement) => {
	const options = [...select.querySelectorAll("option")];
	const chosen = options.filter((option) => option.hasAttribute("selected")).at(-1) ?? options.at(0);
	return chosen ? (chosen.getAttribute("value") ?? chosen.textContent) : "";
};
const valueIs =
	(selector: string, expected: string) =>
	(root: Element, phase: "server" | "hydrated"): string[] => {
		const el = field(root, selector);
		if (!el) return [`no ${selector}`];
		const actual = phase === "server" && el instanceof HTMLSelectElement ? firstPaintSelectValue(el) : el.value;
		return actual === expected
			? []
			: [`${selector} shows ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`];
	};

/** Assertions on the parsed server markup and on the hydrated DOM (`test/hydration.ts`). */
export const checks: Partial<Record<string, (root: Element, phase: "server" | "hydrated") => string[]>> = {
	DatePicker: valueIs("input", "2026-12-18"),
};
