/**
 * SSR smoke cases for the U10 data-display unit (`--entry
 * spike/units/u10-data-display/entry.tsx --cases
 * spike/units/u10-data-display/ssr-cases.tsx`), keyed by export name in
 * spike/units/u10-data-display/entry.tsx. Copied verbatim from
 * test/ssr-cases.tsx; imports the unit barrel, not src/index. Merges back into
 * test/ssr-cases.tsx in task 1.3.
 */
import type { JSX } from "@solidjs/web";
import { Avatar, AvatarGroup, Badge, Breadcrumb, ListRow, ListRowGroup, ProgressRing } from "./entry";

export const cases: Partial<Record<string, () => JSX.Element>> = {
	Avatar: () => <Avatar name="Ada Lovelace" />,
	AvatarGroup: () => <AvatarGroup items={[{ name: "Ada" }, { name: "Grace" }]} />,
	Badge: () => (
		<>
			<Badge variant="success">ok</Badge>
			<Badge shape="plain">12</Badge>
		</>
	),
	Breadcrumb: () => <Breadcrumb items={[{ label: "home", href: "/" }, { label: "here" }]} />,
	ListRow: () => (
		<>
			<ListRow title="row" />
			<ListRow
				title="A long title that will not fit on one line and clamps instead"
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
		</>
	),
	ListRowGroup: () => (
		<ListRowGroup>
			<ListRow title="one" />
			<ListRow title="two" />
		</ListRowGroup>
	),
	ProgressRing: () => <ProgressRing value={0.4} label="progress" />,
};
