/**
 * U9 composites spike barrel (task 1.2, D3): the six composite components,
 * imported from their component files — NOT from src/index, which drags in
 * every not-yet-ported component. The scoped SSR/hydration runs
 * (`--entry spike/units/u9-composites/entry.tsx --cases ...`) point at this
 * barrel. Merged back into test/*-cases.tsx and deleted in task 1.3.
 */
export {
	ChipInput,
	type ChipInputProps,
	type ChipInputLayout,
} from "../../../src/components/chip-input";
export { Fieldset, type FieldsetProps } from "../../../src/components/fieldset";
export {
	SegmentedControl,
	type SegmentedItem,
	type SegmentedControlSize,
	type SegmentedControlProps,
} from "../../../src/components/segmented-control";
export {
	StatStrip,
	type StatStripItem,
	type StatStripProps,
} from "../../../src/components/stat-strip";
export {
	PageHeader,
	type PageHeaderActionsAlign,
	type PageHeaderProps,
} from "../../../src/components/page-header";
export { ErrorState, type ErrorStateProps } from "../../../src/components/error-state";
