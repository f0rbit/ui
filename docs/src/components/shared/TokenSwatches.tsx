import { For } from "solid-js";
import { type JSX } from "@solidjs/web";
import { tokens, type Theme, type TokenName } from "@f0rbit/ui";

// Everything here is read from the exported `tokens` (the same data as tokens.json), so it can't drift.
const THEMES: Theme[] = ["light", "dark"];
const TONES = ["success", "error", "warning", "info", "neutral"] as const;
const names = Object.keys(tokens.light) as TokenName[];

const isTone = (name: string) => TONES.some((tone) => name.startsWith(`--${tone}-`));
const isChart = (name: string) => name.startsWith("--chart-");
const isColour = (value: string) => /^(oklch|rgb|hsl|#|color-mix)|^var\(--|^transparent$/.test(value);

const colourNames = names.filter((name) => !isTone(name) && !isChart(name) && isColour(tokens.light[name]));
const chartNames = names.filter(isChart);

// Scope one theme's resolved values to a panel, so both themes render side by side on any page theme.
const themeStyle = (theme: Theme): JSX.CSSProperties => ({
	...Object.fromEntries(names.map((name) => [name, tokens[theme][name]])),
	background: "var(--bg)",
	color: "var(--fg)",
});

function Swatch(props: { name: TokenName; theme: Theme }) {
	return (
		<div class="token-swatch">
			<span class="token-chip" style={{ background: `var(${props.name})` }} />
			<code class="token-name">{props.name}</code>
			<span class="token-value">{tokens[props.theme][props.name]}</span>
		</div>
	);
}

function ThemePanels(props: { children: (theme: Theme) => JSX.Element }) {
	return (
		<div class="token-themes not-content">
			<For each={THEMES}>
				{(theme) => (
					<div class="token-panel" style={themeStyle(theme)}>
						<span class="token-theme-label">{theme}</span>
						{props.children(theme)}
					</div>
				)}
			</For>
		</div>
	);
}

export function ColourSwatches() {
	return (
		<ThemePanels>
			{(theme) => <For each={colourNames}>{(name) => <Swatch name={name} theme={theme} />}</For>}
		</ThemePanels>
	);
}

export function ToneSwatches() {
	return (
		<ThemePanels>
			{() => (
				<For each={TONES}>
					{(tone) => (
						<div class="token-tone">
							<span
								class="token-tone-chip"
								style={{
									background: `var(--${tone}-bg)`,
									color: `var(--${tone}-fg)`,
									border: `1px solid var(--${tone}-border)`,
								}}
							>
								{tone}
							</span>
							<span class="token-tone-parts">
								<For each={["bg", "fg", "border"]}>
									{(part) => (
										<span class="token-tone-part">
											<span class="token-chip token-chip-sm" style={{ background: `var(--${tone}-${part})` }} />
											<code>{part}</code>
										</span>
									)}
								</For>
							</span>
						</div>
					)}
				</For>
			)}
		</ThemePanels>
	);
}

export function ChartSwatches() {
	return (
		<ThemePanels>
			{(theme) => <For each={chartNames}>{(name) => <Swatch name={name} theme={theme} />}</For>}
		</ThemePanels>
	);
}
