import { Button, IconBookmark, IconClose, IconExternal, IconMore, IconSearch } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const iconButtons = [
	{ label: "close", icon: () => <IconClose /> },
	{ label: "search", icon: () => <IconSearch /> },
	{ label: "more", icon: () => <IconMore /> },
	{ label: "open external", icon: () => <IconExternal /> },
	{ label: "bookmark", icon: () => <IconBookmark /> },
];

export function IconDemo() {
	return (
		<DemoContainer title="Icon">
			<div id="icon-demo">
				<h4>glyphs</h4>
				<div class="stack stack-sm">
					<div class="cluster" style={{ gap: "var(--space-sm)" }}>
						<IconClose />
						<IconSearch />
						<IconMore />
						<IconExternal />
						<IconBookmark />
					</div>
					<div class="cluster" style={{ gap: "var(--space-sm)" }}>
						<IconClose size={20} />
						<IconSearch size={20} />
						<IconMore size={20} />
						<IconExternal size={20} />
						<IconBookmark size={20} />
					</div>
					<p class="demo-hint">the same five glyphs at 16 and 20</p>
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
