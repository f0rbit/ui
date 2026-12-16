/**
 * SSR smoke cases for the U4 forms unit (`--entry spike/units/u4-forms/entry.tsx
 * --cases spike/units/u4-forms/ssr-cases.tsx`), keyed by export name in the
 * unit's entry. Copied verbatim from test/ssr-cases.tsx; imports the unit
 * barrel, not src/index. Merges back into test/ssr-cases.tsx in task 1.3.
 */
import type { JSX } from "@solidjs/web";
import { FileDrop, NumberInput, RadioGroup, Slider, Splitter } from "./entry";

const noop = () => undefined;

export const cases: Partial<Record<string, () => JSX.Element>> = {
	FileDrop: () => <FileDrop onFiles={noop} accept=".csv" hint="or drop .csv here · up to 10 MB" />,
	NumberInput: () => <NumberInput label="replicas" min={0} max={12} value={4} onChange={noop} />,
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
	Slider: () => (
		<>
			<Slider label="deploy size" value={40} onChange={noop} />
			<Slider label="price" range min={0} max={100} minGap={10} value={[20, 70]} onChange={noop} />
		</>
	),
	Splitter: () => (
		<Splitter label="editor" start={<div>left pane</div>} end={<div>right pane</div>} value={40} onChange={noop} />
	),
};
