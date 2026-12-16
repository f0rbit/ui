/**
 * Hydration cases for the u3-pickers unit (`--entry
 * spike/units/u3-pickers/entry.tsx --cases
 * spike/units/u3-pickers/hydration-cases.tsx`), copied verbatim from
 * test/hydration-cases.tsx; imports the unit barrel, not src/index. Merges back
 * into test/hydration-cases.tsx in task 1.3 (the cases already exist there
 * unchanged).
 */
import type { JSX } from "@solidjs/web";
import { Calendar, Combobox } from "./entry";

const noop = () => undefined;

export const cases: Record<string, () => JSX.Element> = {
	// Value-bearing form controls: see `checks` below.
	"Combobox (select)": () => (
		<Combobox label="repo" options={[{ value: "atlas", label: "Atlas" }]} value="atlas" onChange={noop} clearable />
	),
	"Combobox (free)": () => (
		<Combobox
			mode="free"
			label="search"
			options={[
				{ value: "atlas", label: "Atlas" },
				{ value: "pulse", label: "Pulse" },
			]}
			value={'typed "text" & more'}
			onChange={noop}
			onCommit={noop}
		/>
	),
	Calendar: () => <Calendar value="2026-12-18" today="2026-12-14" onChange={noop} />,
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
	"Combobox (select)": valueIs("input", "Atlas"),
	"Combobox (free)": valueIs("input", 'typed "text" & more'),
	Calendar: (root) => {
		const day = root.querySelector('[data-date="2026-12-18"]');
		if (!day) return ["no cell [data-date=2026-12-18]"];
		// aria-selected sits on the gridcell wrapper, not the day button.
		return day.parentElement?.getAttribute("aria-selected") === "true" ? [] : ["selected cell lost aria-selected"];
	},
};
