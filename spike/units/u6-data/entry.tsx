/**
 * U6 data spike barrel: the unit's components only, imported from their
 * component files — NOT from src/index, which drags in every not-yet-ported
 * component. Used by the scoped SSR/hydration runs (`--entry spike/units/
 * u6-data/entry.tsx`). Merged back into the test runners in task 1.3.
 */
export {
	DataTable,
	type DataTableProps,
	type DataTableColumn,
	type DataTableAlign,
} from "../../../src/components/data-table";
export {
	MiniChart,
	type MiniChartProps,
	type MiniChartSize,
	type MiniChartTone,
	type MiniChartPoint,
	type MiniChartSeries,
} from "../../../src/components/mini-chart";
export { Pagination, type PaginationProps, type PaginationItem } from "../../../src/components/pagination";
