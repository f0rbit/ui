import { createSignal, createEffect } from "solid-js";
import { Button, Badge, Input, Stat, Status, Collapsible, Dropdown, DropdownMenu, DropdownItem, Spinner } from "@f0rbit/ui";

type ThemeSettings = {
	accentHue: number;
	radius: number;
	spacing: number;
};

const defaultSettings: ThemeSettings = {
	accentHue: 280,
	radius: 0.25,
	spacing: 1,
};

const colorPresets = [
	{ name: "Purple", hue: 280 },
	{ name: "Blue", hue: 220 },
	{ name: "Green", hue: 150 },
	{ name: "Orange", hue: 30 },
	{ name: "Pink", hue: 330 },
	{ name: "Teal", hue: 180 },
];

export default function ThemePlayground() {
	const [settings, setSettings] = createSignal<ThemeSettings>({ ...defaultSettings });
	let preview_ref: HTMLDivElement | undefined;

	const updateSetting = <K extends keyof ThemeSettings>(key: K, value: ThemeSettings[K]) => {
		setSettings((prev) => ({ ...prev, [key]: value }));
	};

	const resetSettings = () => {
		setSettings({ ...defaultSettings });
	};

	// Apply theme variables to the preview container
	createEffect(
		() => settings(),
		(s) => {
			if (!preview_ref) return;

			// Calculate accent color based on hue with higher chroma for visibility
			const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
			const accentL = isDark ? 0.65 : 0.5;
			const accentC = 0.15; // Higher chroma for more saturated colors

			preview_ref.style.setProperty("--accent", `oklch(${String(accentL)} ${String(accentC)} ${String(s.accentHue)})`);
			preview_ref.style.setProperty("--radius", `${String(s.radius)}rem`);
			preview_ref.style.setProperty("--radius-lg", `${String(s.radius * 2)}rem`);
			// Pill radius for badges/status - scales from pill (9999px) down to match radius
			const pillRadius = s.radius < 0.5 ? `${String(s.radius + 0.5)}rem` : "9999px";
			preview_ref.style.setProperty("--radius-pill", pillRadius);
			preview_ref.style.setProperty("--space-xs", `${String(0.25 * s.spacing)}rem`);
			preview_ref.style.setProperty("--space-sm", `${String(0.35 * s.spacing)}rem`);
			preview_ref.style.setProperty("--space-md", `${String(0.75 * s.spacing)}rem`);
			preview_ref.style.setProperty("--space-lg", `${String(1.5 * s.spacing)}rem`);
		},
	);

	const isDefault = () => {
		const s = settings();
		return (
			s.accentHue === defaultSettings.accentHue &&
			s.radius === defaultSettings.radius &&
			s.spacing === defaultSettings.spacing
		);
	};

	return (
		<div class="theme-playground">
			<div class="theme-controls">
				<div class="control-section">
					<label class="control-label">Accent Color</label>
					<div class="cluster color-presets">
						{colorPresets.map((preset) => (
							<button
								type="button"
								class={["color-swatch", { active: settings().accentHue === preset.hue }]}
								style={{ "--swatch-hue": preset.hue }}
								onClick={() => updateSetting("accentHue", preset.hue)}
								aria-label={preset.name}
								title={preset.name}
							/>
						))}
					</div>
				</div>

				<div class="control-section">
					<label class="control-label">
						Border Radius
						<span class="control-value">{settings().radius}rem</span>
					</label>
					<input
						type="range"
						min="0"
						max="1"
						step="0.05"
						value={settings().radius}
						onInput={(e) => updateSetting("radius", parseFloat(e.currentTarget.value))}
						class="control-slider"
					/>
				<div class="row row-between slider-labels">
					<span>Sharp</span>
					<span>Round</span>
				</div>
				</div>

				<div class="control-section">
					<label class="control-label">
						Spacing
						<span class="control-value">{settings().spacing.toFixed(1)}x</span>
					</label>
					<input
						type="range"
						min="0.5"
						max="1.5"
						step="0.1"
						value={settings().spacing}
						onInput={(e) => updateSetting("spacing", parseFloat(e.currentTarget.value))}
						class="control-slider"
					/>
				<div class="row row-between slider-labels">
					<span>Compact</span>
					<span>Spacious</span>
				</div>
				</div>

				<Button
					variant="secondary"
					onClick={resetSettings}
					disabled={isDefault()}
					class="reset-button"
				>
					Reset to Default
				</Button>
			</div>

			<div class="theme-preview" ref={(el) => (preview_ref = el)}>
				<div class="preview-card">
					<div class="preview-card-header">
						<span class="preview-card-title">Dashboard</span>
						<Dropdown trigger={(p) => <Button variant="ghost" size="sm" {...p}>Options</Button>}>
							<DropdownMenu>
								<DropdownItem>Edit</DropdownItem>
								<DropdownItem>Duplicate</DropdownItem>
								<DropdownItem>Delete</DropdownItem>
							</DropdownMenu>
						</Dropdown>
					</div>
					<div class="preview-card-body">
						<div class="grid grid-3 preview-stats">
							<Stat value="423" label="Users" />
							<Stat value="98%" label="Uptime" />
							<Stat value="12" label="Tasks" />
						</div>

						<Input placeholder="Search users..." />

						<div class="cluster preview-actions">
							<Button variant="primary">Submit</Button>
							<Button variant="secondary">Cancel</Button>
							<Spinner />
						</div>

						<div class="cluster preview-badges">
							<Badge>Default</Badge>
							<Badge variant="success">Success</Badge>
							<Badge variant="warning">Warning</Badge>
							<Status state="active" />
						</div>

						<Collapsible trigger="View details">
							<p class="preview-text">Additional content that can be expanded or collapsed. This demonstrates the Collapsible component.</p>
						</Collapsible>
					</div>
				</div>
			</div>
		</div>
	);
}
