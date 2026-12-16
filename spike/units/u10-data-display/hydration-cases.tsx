/**
 * Hydration cases for the U10 data-display unit (`--entry
 * spike/units/u10-data-display/entry.tsx --cases
 * spike/units/u10-data-display/hydration-cases.tsx`). The ListRow cases carry
 * JSX in every slot (leading/title/subtitle/trailing), so a slot read twice
 * would break hydration. Copied verbatim from test/hydration-cases.tsx;
 * imports the unit barrel, not src/index. Merges back into
 * test/hydration-cases.tsx in task 1.3.
 */
import { For, type JSX, Show } from "solid-js";
import { Badge, ListRow, ProgressRing } from "./entry";

const noop = () => undefined;
const rows = [
	{ chip: "deploy", title: "deploy", sha: "abc1234", detail: "staging", count: 3 },
	{ chip: "rollback", title: "rollback", sha: "", detail: "production", count: 0 },
];

export const cases: Record<string, () => JSX.Element> = {
	ListRow: () => (
		<ListRow
			leading={<span class="dot" />}
			title={<span>row</span>}
			subtitle={<em>sub</em>}
			trailing={<Badge>3</Badge>}
			href="/row"
		/>
	),
	"ListRow (button)": () => <ListRow leading={<i>x</i>} title={<span>row</span>} onClick={noop} />,
	"ListRow (clamp, plain title)": () => (
		<ListRow
			title="A long title that will not fit on one line and clamps to two instead"
			subtitle="example.com · 2h"
			titleLines={2}
			leadingAlign="first-line"
			trailingAlign="start"
			trailing={
				<Badge size="sm" shape="plain">
					12
				</Badge>
			}
		/>
	),
	"ListRow (in For, components + Show in slots)": () => (
		<For each={rows}>
			{(row) => (
				<ListRow
					leading={<Badge variant="success">{row.chip}</Badge>}
					title={
						<>
							{row.title}
							<Show when={row.sha}>{(sha) => <span class="mono"> {sha()}</span>}</Show>
						</>
					}
					subtitle={row.detail}
					trailing={
						<Show when={row.count} fallback={<span>none</span>}>
							{(count) => <span>×{count()}</span>}
						</Show>
					}
					onClick={noop}
				/>
			)}
		</For>
	),
	ProgressRing: () => (
		<ProgressRing value={0.5} label="half" size={40}>
			<b>50%</b>
		</ProgressRing>
	),
};
