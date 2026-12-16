/**
 * U8b nav + tree hydration cases (`--entry spike/units/u8b-nav-tree/entry.tsx
 * --cases spike/units/u8b-nav-tree/hydration-cases.tsx`). The unit's cases and
 * checks copied verbatim from test/hydration-cases.tsx; imports the unit's spike
 * barrel plus already-ported components (Badge), not src/index. Task 1.3 merges
 * these back into test/hydration-cases.tsx. The NavList check is an addition for
 * this unit's roving-tab-stop contract (aria-current and the SSR tab stop must
 * survive hydration; test/hydration-cases.tsx has no NavList check today).
 */
import type { JSX } from "@solidjs/web";
import { Badge } from "../../../src/components/badge";
import { NavGroup, NavItem, NavList, Tree } from "./entry";

export const cases: Record<string, () => JSX.Element> = {
	NavList: () => (
		<NavList label="docs" value="hacker-news">
			<NavItem value="inbox" count={12} leading={<i>▣</i>} trailing={<Badge>new</Badge>}>
				Inbox
			</NavItem>
			<NavGroup title="Projects" collapsible defaultOpen={false}>
				<NavItem value="atlas" count={4}>
					Atlas
				</NavItem>
			</NavGroup>
			<NavGroup title="Feeds">
				<NavItem value="hacker-news" href="#hacker-news">
					Hacker News
				</NavItem>
			</NavGroup>
		</NavList>
	),
	Tree: () => (
		<Tree
			nodes={[{ id: "1", label: "root", data: "root body", children: [{ id: "2", label: "leaf", data: "leaf body" }] }]}
			defaultExpanded={["1"]}
			renderBody={(node) => <p>body for {node.data}</p>}
		/>
	),
};

/** Assertions on the parsed server markup and on the hydrated DOM (`test/hydration.ts`). */
export const checks: Partial<Record<string, (root: Element, phase: "server" | "hydrated") => string[]>> = {
	NavList: (root) => {
		const current = root.querySelector('[data-nav-item="hacker-news"]');
		if (!current) return ["missing current nav item"];
		return [
			current.getAttribute("aria-current") === "page" ? "" : "link item lost aria-current=page",
			current.getAttribute("tabindex") === "0" ? "" : "the current item lost the SSR tab stop",
			root.querySelector('[data-nav-item="atlas"]')?.getAttribute("aria-current") === null
				? ""
				: "item inside the collapsed group wrongly aria-current",
		].filter(Boolean);
	},
	Tree: (root) => {
		const body = root.querySelector(".tree-body");
		return body?.textContent === "body for root body" ? [] : ["renderBody content lost on hydration"];
	},
};
