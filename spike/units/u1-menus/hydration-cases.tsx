/**
 * Hydration cases for the U1 menus unit (`--entry
 * spike/units/u1-menus/entry.tsx --cases
 * spike/units/u1-menus/hydration-cases.tsx`). Copied verbatim from
 * test/hydration-cases.tsx; imports the unit's barrel, not src/index. Merges
 * back into test/hydration-cases.tsx in task 1.3.
 */
import type { JSX } from "@solidjs/web";
import { Kbd } from "../../../src/components/kbd";
import { Dropdown, DropdownItem, DropdownMenu } from "./entry";

export const cases: Record<string, () => JSX.Element> = {
	// The menu opens by interaction only, so this proves the closed markup (trigger + item slot) hydrates.
	"Dropdown (closed, trigger + shortcut)": () => (
		<Dropdown trigger={(trigger) => <button {...trigger}>menu</button>}>
			<DropdownMenu>
				<DropdownItem shortcut={<Kbd>⌘K</Kbd>}>palette</DropdownItem>
			</DropdownMenu>
		</Dropdown>
	),
	// 0.4.0: the new props render nothing while closed — the closed markup must hydrate unchanged.
	"Dropdown (closed, avoidCollisions false)": () => (
		<Dropdown avoidCollisions={false} trigger={(trigger) => <button {...trigger}>menu</button>}>
			<DropdownMenu>
				<DropdownItem>rename</DropdownItem>
			</DropdownMenu>
		</Dropdown>
	),
};
