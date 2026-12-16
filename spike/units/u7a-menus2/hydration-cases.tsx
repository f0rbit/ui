/**
 * Hydration cases for the U7a menus2 unit (`--entry
 * spike/units/u7a-menus2/entry.tsx --cases
 * spike/units/u7a-menus2/hydration-cases.tsx`). Copied verbatim from
 * test/hydration-cases.tsx; the case's Dropdown pieces import the dropdown
 * file directly (not src/index). Merges back into test/hydration-cases.tsx in
 * task 1.3.
 */
import type { JSX } from "@solidjs/web";
import { DropdownItem, DropdownMenu } from "../../../src/components/dropdown";
import { ContextMenu } from "./entry";

export const cases: Record<string, () => JSX.Element> = {
	// The menu opens by interaction only (right-click / Shift+F10), so this proves the closed
	// markup — the region slot and the unread menu slot — hydrates unchanged.
	"ContextMenu (closed)": () => (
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
};

/** Assertions on the parsed server markup and on the hydrated DOM (`test/hydration.ts`). */
export const checks: Partial<Record<string, (root: Element, phase: "server" | "hydrated") => string[]>> = {
	"ContextMenu (closed)": (root) => {
		const region = root.querySelector(".context-menu > div");
		return region?.textContent === "right-click region" ? [] : ["context-menu region lost on hydration"];
	},
};
