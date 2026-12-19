import {
	Button,
	IconBookmark,
	IconCalendar,
	IconChevronLeft,
	IconChevronRight,
	IconClose,
	IconExternal,
	IconLink,
	IconMinus,
	IconMore,
	IconPlus,
	IconSearch,
} from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const icons = [IconClose, IconSearch, IconMore, IconExternal, IconBookmark, IconMinus, IconPlus, IconChevronLeft, IconChevronRight, IconCalendar, IconLink];

const iconButtons = [
	{ label: "close", icon: () => <IconClose /> },
	{ label: "search", icon: () => <IconSearch /> },
	{ label: "more", icon: () => <IconMore /> },
	{ label: "open external", icon: () => <IconExternal /> },
	{ label: "bookmark", icon: () => <IconBookmark /> },
	{ label: "add", icon: () => <IconPlus /> },
	{ label: "remove", icon: () => <IconMinus /> },
	{ label: "previous", icon: () => <IconChevronLeft /> },
	{ label: "next", icon: () => <IconChevronRight /> },
	{ label: "schedule", icon: () => <IconCalendar /> },
	{ label: "copy link", icon: () => <IconLink /> },
];

export function IconDemo() {
	return (
		<DemoContainer title="Icon">
			<div id="icon-demo">
				<h4>glyphs</h4>
				<div class="stack stack-sm">
					<div class="cluster" style={{ gap: "var(--space-sm)" }}>
						{icons.map((Icon) => (
							<Icon />
						))}
					</div>
					<div class="cluster" style={{ gap: "var(--space-sm)" }}>
						{icons.map((Icon) => (
							<Icon size={20} />
						))}
					</div>
					<p class="demo-hint">the same eleven glyphs at 16 and 20</p>
				</div>
			</div>

			<div class="demo-section" id="icon-button-demo">
				<h4>icon buttons</h4>
				<div class="stack">
					<div class="cluster" style={{ gap: "var(--space-xs)" }}>
						{iconButtons.map((button) => (
							<Button variant="ghost" icon size="sm" label={button.label}>
								{button.icon()}
							</Button>
						))}
						<Button variant="ghost" icon size="sm" label="bookmarked" pressed>
							<IconBookmark filled />
						</Button>
					</div>
					<div class="cluster" style={{ gap: "var(--space-xs)" }}>
						{iconButtons.map((button) => (
							<Button variant="ghost" icon label={button.label}>
								{button.icon()}
							</Button>
						))}
						<Button variant="ghost" icon label="bookmarked" pressed>
							<IconBookmark filled size={20} />
						</Button>
					</div>
				</div>
			</div>
		</DemoContainer>
	);
}
