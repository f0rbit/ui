import { Timeline, type TimelineItem } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const CheckIcon = () => (
	<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
		<path d="M3 8l3 3 7-7" />
	</svg>
);

const AlertIcon = () => (
	<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
		<path d="M8 5v4M8 11h.01" />
		<circle cx="8" cy="8" r="6" />
	</svg>
);

const InfoIcon = () => (
	<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
		<circle cx="8" cy="8" r="6" />
		<path d="M8 7v4M8 5h.01" />
	</svg>
);

const basicItems: TimelineItem[] = [
	{ id: 1, title: "order placed", timestamp: "10:30 am" },
	{ id: 2, title: "payment confirmed", timestamp: "10:32 am" },
	{ id: 3, title: "processing", timestamp: "10:45 am" },
	{ id: 4, title: "shipped", timestamp: "2:15 pm" },
];

const toneItems: TimelineItem[] = [
	{ id: 1, title: "build started", tone: "info", timestamp: "10:00 am" },
	{ id: 2, title: "tests passed", tone: "success", timestamp: "10:05 am" },
	{ id: 3, title: "linting warnings", tone: "warning", timestamp: "10:06 am" },
	{ id: 4, title: "deployment failed", tone: "error", timestamp: "10:10 am" },
	{ id: 5, title: "retrying deployment", tone: "default", timestamp: "10:15 am" },
];

// Functions, not module constants: the icon JSX needs a render context (SSR throws at module scope).
const makeCustomIconItems = (): TimelineItem[] => [
	{ id: 1, title: "account created", icon: <CheckIcon />, tone: "success", timestamp: "jan 1" },
	{ id: 2, title: "profile completed", icon: <CheckIcon />, tone: "success", timestamp: "jan 2" },
	{ id: 3, title: "verification pending", icon: <AlertIcon />, tone: "warning", timestamp: "jan 3" },
	{ id: 4, title: "review in progress", icon: <InfoIcon />, tone: "info", timestamp: "jan 4" },
];

const makeDetailedItems = (): TimelineItem[] => [
	{
		id: 1,
		title: "pull request opened",
		description: "feat: add new authentication flow",
		timestamp: "2 hours ago",
		tone: "info",
	},
	{
		id: 2,
		title: "code review completed",
		description: "Approved by 2 reviewers with minor suggestions",
		timestamp: "1 hour ago",
		tone: "success",
	},
	{
		id: 3,
		title: "ci checks passed",
		description: "All 47 tests passed, coverage at 94%",
		timestamp: "45 minutes ago",
		tone: "success",
	},
	{
		id: 4,
		title: "merged to main",
		description: "Squash and merge completed",
		timestamp: "30 minutes ago",
		tone: "success",
		icon: <CheckIcon />,
	},
];

const makeEventItems = (): TimelineItem[] => [
	{ id: 1, title: "deployed to production", tone: "success", timestamp: "4 dec", meta: "run_7f3a" },
	{
		id: 2,
		title: "deploy failed",
		tone: "error",
		timestamp: "3 dec",
		meta: "run_6e21",
		children: <span class="text-muted">The smoke check timed out after 30s. Rolled back to run_5d10.</span>,
		defaultExpanded: true,
	},
	{ id: 3, title: "approval requested", tone: "warning", timestamp: "3 dec", meta: "run_6e21" },
];

export function TimelineDemo() {
	return (
		<DemoContainer title="Timeline">
			<div class="demo-section">
				<h4>basic timeline</h4>
				<Timeline items={basicItems} />
			</div>

			<div class="demo-section">
				<h4>tones</h4>
				<Timeline items={toneItems} />
			</div>

			<div class="demo-section">
				<h4>with custom icons</h4>
				<Timeline items={makeCustomIconItems()} />
			</div>

			<div class="demo-section">
				<h4>meta and an expandable body</h4>
				<Timeline items={makeEventItems()} />
			</div>

			<div class="demo-section">
				<h4>with descriptions</h4>
				<Timeline items={makeDetailedItems()} />
			</div>
		</DemoContainer>
	);
}

export default TimelineDemo;
