import { createSignal, createUniqueId } from "solid-js";
import {
	Badge,
	Button,
	Collapsible,
	Dropdown,
	DropdownItem,
	DropdownMenu,
	Input,
	Slider,
	Spinner,
	Stat,
	Status,
	tokens,
	type TokenName,
} from "@f0rbit/ui";

const tone = (token: TokenName) => `var(${token})`;

const accents = [
	{ name: "Purple", color: tone("--chart-1") },
	{ name: "Blue", color: tone("--info-fg") },
	{ name: "Green", color: tone("--chart-5") },
	// Deepened towards the text colour: --chart-3 alone is under 3:1 on the light background.
	{ name: "Orange", color: `color-mix(in oklab, ${tone("--chart-3")} 90%, var(--fg))` },
	{ name: "Pink", color: tone("--chart-6") },
	{ name: "Teal", color: tone("--chart-2") },
] as const;

const spaces: readonly TokenName[] = [
	"--space-2xs",
	"--space-xs",
	"--space-sm",
	"--space-ms",
	"--space-md",
	"--space-ml",
	"--space-lg",
];

type Theme = { accent: string; radius: number; spacing: number };

const defaults: Theme = { accent: accents[0].color, radius: 0.25, spacing: 1 };

// Set on the preview element alone. Tokens are referenced, not copied, so the site's theme still applies.
const previewStyle = (theme: Theme): Record<string, string> => ({
	"--accent": theme.accent,
	"--radius-sm": `${String(theme.radius / 2)}rem`,
	"--radius": `${String(theme.radius)}rem`,
	"--radius-lg": `${String(theme.radius * 2)}rem`,
	...Object.fromEntries(spaces.map((name) => [name, `calc(${tokens.light[name]} * ${String(theme.spacing)})`])),
});

const actions = ["Edit", "Duplicate", "Delete"];

export default function ThemePlayground() {
	const [theme, setTheme] = createSignal<Theme>(defaults);
	const [query, setQuery] = createSignal("");
	const [message, setMessage] = createSignal("");
	const accentLabel = createUniqueId();
	let search_ref: HTMLInputElement | undefined;
	let swatches_ref: HTMLDivElement | undefined;

	const update = (patch: Partial<Theme>) => setTheme((current) => ({ ...current, ...patch }));
	const isDefault = () =>
		theme().accent === defaults.accent && theme().radius === defaults.radius && theme().spacing === defaults.spacing;
	const submit = () => setMessage(query() ? `Preview search: ${query()}` : "Showing all 423 users.");
	// Reset disables itself, which would drop keyboard focus to the page.
	const reset = () => {
		setTheme(defaults);
		swatches_ref?.querySelector("button")?.focus();
	};
	const cancel = () => {
		setQuery("");
		setMessage("");
		search_ref?.focus();
	};

	return (
		<div class="theme-playground">
			<div class="theme-controls">
				<div class="theme-control">
					<b id={accentLabel}>Accent color</b>
					<div
						class="theme-swatches"
						role="group"
						aria-labelledby={accentLabel}
						ref={(element: HTMLDivElement) => (swatches_ref = element)}
					>
						{accents.map((accent) => (
							<Button
								variant="ghost"
								icon
								label={accent.name}
								title={accent.name}
								pressed={theme().accent === accent.color}
								class="theme-swatch"
								style={{ "--sample": accent.color }}
								onClick={() => update({ accent: accent.color })}
							>
								<span class="theme-swatch-dot" aria-hidden="true" />
							</Button>
						))}
					</div>
				</div>

				<div class="theme-control">
					<Slider
						label="Border radius"
						min={0}
						max={1}
						step={0.05}
						value={theme().radius}
						formatValue={(value) => `${String(value)}rem`}
						onChange={(radius) => update({ radius })}
					/>
					<div class="theme-captions">
						<span>Sharp</span>
						<span>Round</span>
					</div>
				</div>

				<div class="theme-control">
					<Slider
						label="Spacing"
						min={0.5}
						max={1.5}
						step={0.1}
						value={theme().spacing}
						formatValue={(value) => `${value.toFixed(1)}×`}
						onChange={(spacing) => update({ spacing })}
					/>
					<div class="theme-captions">
						<span>Compact</span>
						<span>Spacious</span>
					</div>
				</div>

				<div>
					<Button variant="secondary" size="sm" disabled={isDefault()} onClick={reset}>
						Reset to default
					</Button>
				</div>
			</div>

			<div class="theme-preview card card-outline" style={previewStyle(theme())}>
				<div class="theme-preview-head">
					<h3>Dashboard</h3>
					<Dropdown
						trigger={(props) => (
							<Button variant="secondary" size="sm" {...props}>
								Options
							</Button>
						)}
					>
						<DropdownMenu>
							{actions.map((action) => (
								<DropdownItem onClick={() => setMessage(`${action} selected · preview only`)}>{action}</DropdownItem>
							))}
						</DropdownMenu>
					</Dropdown>
				</div>

				<div class="theme-stats">
					<Stat value="423" label="Users" />
					<Stat value="98%" label="Uptime" />
					<Stat value="12" label="Tasks" />
				</div>

				<Input
					type="search"
					placeholder="Search users…"
					aria-label="Search users"
					ref={(element: HTMLInputElement) => (search_ref = element)}
					value={query()}
					onInput={(event) => setQuery(event.currentTarget.value)}
					onKeyDown={(event) => {
						if (event.key === "Enter") submit();
					}}
				/>

				<div class="theme-line">
					<Button variant="secondary" class="theme-submit" onClick={submit}>
						Submit
					</Button>
					<Button variant="ghost" onClick={cancel}>
						Cancel
					</Button>
					<Spinner />
				</div>

				<small class="theme-status" role="status">
					{message()}
				</small>

				<div class="theme-line">
					<Badge>Default</Badge>
					<Badge variant="success">Success</Badge>
					<Badge variant="warning">Warning</Badge>
					<Status state="active" />
				</div>

				<Collapsible trigger="View details">
					<p>This Collapsible keeps the dashboard summary visible while you inspect the details.</p>
				</Collapsible>
			</div>
		</div>
	);
}
