/**
 * U1 menus spike barrel (task 1.1, D3): Dropdown + Tooltip only, imported from
 * their component files — NOT from src/index, which drags in every
 * not-yet-ported component. The scoped SSR/hydration runs
 * (`--entry spike/units/u1-menus/entry.tsx --cases ...`) point at this barrel.
 * Merged back into test/*-cases.tsx and deleted in task 1.3.
 */
export {
	Dropdown,
	DropdownDivider,
	DropdownItem,
	DropdownMenu,
	type DropdownMenuAlign,
	type DropdownTriggerProps,
	type DropdownProps,
	type DropdownMenuProps,
	type DropdownItemProps,
	type MenuContextValue,
	type FocusMode,
	type MenuController,
	type MenuAnchorOptions,
} from "../../../src/components/dropdown";
export { Tooltip, type TooltipPlacement, type TooltipProps } from "../../../src/components/tooltip";
