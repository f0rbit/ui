/**
 * SSR smoke cases for the U1 menus unit (`--entry spike/units/u1-menus/entry.tsx
 * --cases spike/units/u1-menus/ssr-cases.tsx`), keyed by export name in the
 * entry barrel. Copied verbatim from test/ssr-cases.tsx; imports the unit's
 * barrel, not src/index. Merges back into test/ssr-cases.tsx in task 1.3.
 */
import type { JSX } from "@solidjs/web";
import { Dropdown, DropdownDivider, DropdownItem, DropdownMenu, Tooltip } from "./entry";

export const cases: Partial<Record<string, () => JSX.Element>> = {
	Dropdown: () => (
		<Dropdown trigger={(p) => <button {...p}>open</button>}>
			<DropdownMenu>
				<DropdownItem>one</DropdownItem>
				<DropdownDivider />
			</DropdownMenu>
		</Dropdown>
	),
	DropdownDivider: () => <DropdownDivider />,
	DropdownItem: () => <DropdownItem>item</DropdownItem>,
	DropdownMenu: () => (
		<Dropdown trigger={(p) => <button {...p}>open</button>}>
			<DropdownMenu>
				<DropdownItem>item</DropdownItem>
			</DropdownMenu>
		</Dropdown>
	),
	Tooltip: () => (
		<Tooltip content="hint">
			<span>hover</span>
		</Tooltip>
	),
};
