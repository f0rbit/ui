/**
 * SSR smoke cases for the U9 composites unit (`--entry
 * spike/units/u9-composites/entry.tsx --cases
 * spike/units/u9-composites/ssr-cases.tsx`), keyed by export name in the
 * entry barrel. Copied verbatim from test/ssr-cases.tsx; imports the unit's
 * barrel, not src/index. Merges back into test/ssr-cases.tsx in task 1.3.
 */
import type { JSX } from "@solidjs/web";
import { ChipInput, ErrorState, Fieldset, PageHeader, SegmentedControl, StatStrip } from "./entry";

const noop = () => undefined;

export const cases: Partial<Record<string, () => JSX.Element>> = {
	ChipInput: () => <ChipInput value={["a"]} onChange={noop} />,
	ErrorState: () => <ErrorState code="404" title="page not found" />,
	Fieldset: () => <Fieldset legend="group">fields</Fieldset>,
	PageHeader: () => <PageHeader title="pipelines" />,
	SegmentedControl: () => (
		<SegmentedControl items={[{ value: "a" }, { value: "b", count: 2 }]} value="a" onChange={noop} />
	),
	StatStrip: () => (
		<StatStrip
			label="totals"
			items={[
				{ label: "runs", value: "12", delta: { value: "+2", tone: "success", direction: "up" } },
				{ label: "failed", value: "1" },
			]}
		/>
	),
};
