import { createSignal } from "solid-js";
import { NavGroup, NavItem, NavList, Status } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const icon = (d: string) => (
	<svg
		width="1em"
		height="1em"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path d={d} />
	</svg>
);

const InboxIcon = () => icon("M22 12h-6l-2 3h-4l-2-3H2 M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z");
const StarIcon = () => icon("m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z");
const FolderIcon = () => icon("M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z");
const RssIcon = () => icon("M4 11a9 9 0 0 1 9 9 M4 4a16 16 0 0 1 16 16 M5 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z");

export function NavListDemo() {
	const [current, setCurrent] = createSignal("inbox");
	return (
		<DemoContainer title="NavList">
			<div id="nav-list-demo">
				{/* Targets for the demo's links */}
				<span id="hacker-news" />
				<span id="lobsters" />
				<NavList label="Demo sections" value={current()} onValueChange={setCurrent}>
					<ul class="nav-items">
						<NavItem value="inbox" leading={<InboxIcon />} count={12}>
							Inbox
						</NavItem>
						<NavItem value="starred" leading={<StarIcon />} trailing={<Status state="active" variant="dot" />}>
							Starred
						</NavItem>
						<NavItem value="long" leading={<FolderIcon />}>
							A very long navigation label that has to truncate when the sidebar is only 390 pixels wide
						</NavItem>
					</ul>

					<NavGroup title="Projects" collapsible>
						<NavItem value="atlas" count={4}>
							Atlas
						</NavItem>
						<NavItem value="beacon" count={2}>
							Beacon
						</NavItem>
					</NavGroup>

					<NavGroup title="Feeds">
						<NavItem value="hacker-news" href="#hacker-news" leading={<RssIcon />}>
							Hacker News
						</NavItem>
						<NavItem value="lobsters" href="#lobsters" leading={<RssIcon />}>
							Lobsters
						</NavItem>
					</NavGroup>

					<NavGroup title="Archives" collapsible defaultOpen={false}>
						<NavItem value="y2024">2024</NavItem>
						<NavItem value="y2023">2023</NavItem>
					</NavGroup>
				</NavList>
			</div>
		</DemoContainer>
	);
}

export default NavListDemo;
