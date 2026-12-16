/**
 * U10 data-display spike barrel: the unit's components only, imported from
 * their component files — NOT from src/index, which drags in every
 * not-yet-ported component. Used by the scoped SSR/hydration runs
 * (`--entry spike/units/u10-data-display/entry.tsx`). Merged back into the
 * test runners in task 1.3.
 *
 * Badge is exported too: it is already ported (U2) and appears verbatim in
 * the ListRow/ProgressRing cases copied from test/*-cases.tsx.
 */
export {
	Avatar,
	AvatarGroup,
	initials,
	type AvatarProps,
	type AvatarGroupProps,
	type AvatarGroupItem,
	type AvatarSize,
} from "../../../src/components/avatar";
export { Breadcrumb, type BreadcrumbProps, type BreadcrumbItem } from "../../../src/components/breadcrumb";
export { ListRow, ListRowGroup, type ListRowProps, type ListRowGroupProps } from "../../../src/components/list-row";
export {
	ProgressRing,
	type ProgressRingProps,
	// The alias stays until Phase 3 (plan U10 row).
	type ProgressRingTone,
} from "../../../src/components/progress-ring";
export { Badge, type BadgeProps } from "../../../src/components/badge";
