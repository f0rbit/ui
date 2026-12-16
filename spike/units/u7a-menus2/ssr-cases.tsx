/**
 * SSR smoke cases for the U7a menus2 unit (`--entry
 * spike/units/u7a-menus2/entry.tsx --cases
 * spike/units/u7a-menus2/ssr-cases.tsx`), keyed by export name in the entry
 * barrel. Copied verbatim from test/ssr-cases.tsx; the ContextMenu cases'
 * Dropdown pieces import the dropdown file directly (not src/index). Merges
 * back into test/ssr-cases.tsx in task 1.3.
 */
import type { JSX } from "@solidjs/web";
import { Dropdown, DropdownItem, DropdownMenu } from "../../../src/components/dropdown";
import { ContextMenu, MultiSelect } from "./entry";

const noop = () => {};

export const cases: Partial<Record<string, () => JSX.Element>> = {
	ContextMenu: () => (
		<ContextMenu
			menu={
				<DropdownMenu align="start">
					<DropdownItem>cut</DropdownItem>
				</DropdownMenu>
			}
		>
			<div>right-click region</div>
		</ContextMenu>
	),
	MultiSelect: () => <MultiSelect options={[{ value: "a", label: "A" }]} value={["a"]} onChange={noop} />,
};
