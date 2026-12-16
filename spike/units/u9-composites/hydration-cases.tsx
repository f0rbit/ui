/**
 * Hydration cases for the U9 composites unit (`--entry
 * spike/units/u9-composites/entry.tsx --cases
 * spike/units/u9-composites/hydration-cases.tsx`). Copied verbatim from
 * test/hydration-cases.tsx; imports the unit's barrel, not src/index
 * (Button/Badge come from their component files: they are another unit's
 * components but are only used as slot children here). Merges back into
 * test/hydration-cases.tsx in task 1.3.
 */
import type { JSX } from "@solidjs/web";
import { Badge } from "../../../src/components/badge";
import { Button } from "../../../src/components/button";
import { ChipInput, ErrorState, Fieldset, PageHeader, SegmentedControl } from "./entry";

const noop = () => undefined;

export const cases: Record<string, () => JSX.Element> = {
	ChipInput: () => <ChipInput value={["one", "two"]} onChange={noop} />,
	PageHeader: () => (
		<PageHeader
			breadcrumb={<a href="/">home</a>}
			title={<span>pipelines</span>}
			meta={<Badge>live</Badge>}
			description={<em>every run</em>}
			actions={<Button variant="primary">new</Button>}
		/>
	),
	"PageHeader (centre actions)": () => (
		<PageHeader title="runs" actionsAlign="center" actions={<Button variant="primary">new</Button>} />
	),
	Fieldset: () => (
		<Fieldset legend={<span>access</span>} description={<em>optional</em>} count={2}>
			<span>fields</span>
		</Fieldset>
	),
	ErrorState: () => (
		<ErrorState
			code={<span>error 404</span>}
			title="page not found"
			description={<em>It may have moved.</em>}
			actions={<Button variant="primary">go home</Button>}
		/>
	),
	SegmentedControl: () => (
		<SegmentedControl
			label="view"
			value="a"
			items={[
				{ value: "a", label: <span>A</span>, href: "/a", attrs: { "data-testid": "seg-a" } },
				{ value: "b", label: <span>B</span>, href: "/b", count: 2 },
			]}
		/>
	),
};
