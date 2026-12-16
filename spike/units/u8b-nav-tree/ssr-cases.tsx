/**
 * U8b nav + tree SSR smoke cases (`--entry spike/units/u8b-nav-tree/entry.tsx
 * --cases spike/units/u8b-nav-tree/ssr-cases.tsx`), keyed by export name in
 * entry.tsx. Copied verbatim from test/ssr-cases.tsx; imports the unit's spike
 * barrel, not src/index. Task 1.3 merges these back into test/ssr-cases.tsx.
 */
import type { JSX } from "@solidjs/web";
import { NavGroup, NavItem, NavList, Tree } from "./entry";

export const cases: Partial<Record<string, () => JSX.Element>> = {
	NavList: () => (
		<NavList label="docs" value="hacker-news">
			<NavItem value="inbox" count={12}>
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
	NavGroup: () => (
		<NavList label="groups">
			<NavGroup title="Projects" collapsible>
				<NavItem value="atlas">Atlas</NavItem>
			</NavGroup>
		</NavList>
	),
	NavItem: () => (
		<NavList label="items" value="inbox">
			<NavItem value="inbox" href="#inbox" count={12} leading={<span>▣</span>}>
				Inbox
			</NavItem>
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
