/**
 * Hydration cases for the U4 forms unit (`--entry spike/units/u4-forms/entry.tsx
 * --cases spike/units/u4-forms/hydration-cases.tsx`), with every check from
 * test/hydration-cases.tsx for the unit's exports. Copied verbatim apart from
 * the imports (unit barrel instead of src/index, `type JSX` from @solidjs/web).
 * Merges back into test/hydration-cases.tsx in task 1.3.
 */
import type { JSX } from "@solidjs/web";
import { FileDrop, NumberInput, RadioGroup, Slider, Splitter } from "./entry";

const noop = () => undefined;

export const cases: Record<string, () => JSX.Element> = {
	RadioGroup: () => (
		<RadioGroup
			label="Rollout"
			name="rollout"
			value="onebox"
			onChange={noop}
			options={[
				{ value: "staging", label: "Staging" },
				{ value: "onebox", label: "Onebox" },
			]}
		/>
	),
	Slider: () => <Slider label="deploy size" value={40} onChange={noop} />,
	"Slider (range)": () => <Slider label="price" range value={[20, 70]} onChange={noop} />,
	NumberInput: () => <NumberInput label="replicas" min={0} max={12} value={4} onChange={noop} />,
	FileDrop: () => (
		<FileDrop onFiles={noop} accept=".csv" hint="or drop .csv here · up to 10 MB" dropHint="release to import" />
	),
	Splitter: () => (
		<Splitter
			label="editor"
			start={<div>left pane</div>}
			end={<div>right pane</div>}
			defaultValue={40}
			onChange={noop}
		/>
	),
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
const checkedIs =
	(selector: string, expected: boolean) =>
	(root: Element): string[] => {
		const el = field(root, selector);
		if (!(el instanceof HTMLInputElement)) return [`no ${selector}`];
		return el.checked === expected ? [] : [`${selector}.checked is ${String(el.checked)}`];
	};

/** Assertions on the parsed server markup and on the hydrated DOM (`test/hydration.ts`). */
export const checks: Partial<Record<string, (root: Element, phase: "server" | "hydrated") => string[]>> = {
	RadioGroup: checkedIs('input[value="onebox"]', true),
	Slider: valueIs("input", "40"),
	"Slider (range)": valueIs("input", "20"),
	NumberInput: valueIs(".number-input-field", "4"),
	FileDrop: (root) => {
		const hint = root.querySelector(".file-drop-hint");
		return hint?.textContent === "or drop .csv here · up to 10 MB" ? [] : ["file-drop hint lost on hydration"];
	},
	Splitter: (root) => {
		const pane = root.querySelector(".splitter-pane");
		if (!pane) return ["no splitter pane"];
		return [
			pane.textContent === "left pane" ? "" : `first pane shows ${JSON.stringify(pane.textContent)}`,
			root.querySelector(".splitter-gutter")?.getAttribute("aria-valuenow") === "40"
				? ""
				: "gutter aria-valuenow is not 40",
		].filter(Boolean);
	},
};
