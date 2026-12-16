/**
 * U7a menus2 spike barrel (task 1.2, D3): ContextMenu + MultiSelect only,
 * imported from their component files — NOT from src/index, which drags in
 * every not-yet-ported component. The scoped SSR/hydration runs
 * (`--entry spike/units/u7a-menus2/entry.tsx --cases ...`) point at this
 * barrel. Case JSX that needs Dropdown pieces imports the dropdown file
 * directly (dependencies load transitively). Merged back into
 * test/*-cases.tsx and deleted in task 1.3.
 */
export { ContextMenu, type ContextMenuProps } from "../../../src/components/context-menu";
export {
	MultiSelect,
	type MultiSelectOption,
	type MultiSelectLayout,
	type MultiSelectProps,
} from "../../../src/components/multi-select";
