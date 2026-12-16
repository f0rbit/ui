/**
 * SSR smoke cases for the U6 data unit (`--entry spike/units/u6-data/entry.tsx
 * --cases spike/units/u6-data/ssr-cases.tsx`), keyed by export name in
 * spike/units/u6-data/entry.tsx. Copied verbatim from test/ssr-cases.tsx;
 * imports the unit barrel, not src/index. Merges back into test/ssr-cases.tsx
 * in task 1.3.
 */
import type { JSX } from "@solidjs/web";
import { DataTable, MiniChart, Pagination } from "./entry";

const DAY = 86_400_000;

export const cases: Partial<Record<string, () => JSX.Element>> = {
	DataTable: () => (
		<DataTable columns={[{ key: "name", header: "name" }]} rows={[{ name: "row" }]} rowKey={(row) => row.name} />
	),
	MiniChart: () => (
		<MiniChart
			ariaLabel="requests"
			series={[{ id: "r", label: "requests", points: [1, 2, 3].map((y, i) => ({ x: i * DAY, y })) }]}
		/>
	),
	Pagination: () => <Pagination page={2} pageCount={9} />,
};
