/**
 * The single authored source for every design token. `scripts/build-css.js`
 * renders it to `dist/tokens.css` (light `:root`, plus the dark palette emitted
 * once per selector) and `dist/tokens.json`. Never hand-edit the generated files.
 *
 * A plain string is theme-independent; `{ light, dark }` is themed.
 */
type TokenValue = string | { light: string; dark: string };

const definitions = {
	// Surfaces
	"--bg": { light: "oklch(97% 0.02 290)", dark: "oklch(21% 0.015 280)" },
	"--bg-alt": { light: "oklch(96% 0.01 290)", dark: "oklch(27% 0.02 290)" },
	"--border": { light: "oklch(91% 0.01 290)", dark: "oklch(32% 0.02 290)" },
	// Outline card edge: a step above --border in light so cards don't fade into the page (1.44:1 vs 1.19:1).
	"--border-card": { light: "oklch(85% 0.01 290)", dark: "var(--border)" },
	// Form fields (Input, Textarea, Select, ChipInput, MultiSelect). Light: transparent with a 3:1 edge
	// (3.34:1 on --bg); dark: the --bg-alt fill and --border edge.
	"--field-bg": { light: "transparent", dark: "var(--bg-alt)" },
	"--field-border": { light: "oklch(62% 0.02 290)", dark: "var(--border)" },
	"--field-border-hover": { light: "var(--fg-faint)", dark: "var(--border)" },
	"--skeleton": {
		light: "color-mix(in oklch, var(--fg) 9%, var(--bg))",
		dark: "color-mix(in oklch, var(--bg-alt) 60%, var(--border))",
	},

	// Text
	"--fg": { light: "oklch(1% 0.02 290)", dark: "oklch(100% 0 0)" },
	"--fg-muted": { light: "oklch(25% 0.02 290)", dark: "oklch(85% 0.02 290)" },
	"--fg-subtle": { light: "oklch(35% 0.02 290)", dark: "oklch(75% 0.02 290)" },
	"--fg-faint": { light: "oklch(50% 0.03 290)", dark: "oklch(68% 0.03 290)" },

	// Accent + primary
	"--accent": { light: "oklch(46% 0.015 300)", dark: "oklch(80% 0.04 280)" },
	"--accent-fg": "var(--bg)",
	"--primary-tint-hover": "color-mix(in oklch, var(--accent) 8%, transparent)",
	"--primary-tint-active": "color-mix(in oklch, var(--accent) 14%, transparent)",

	// Tones: -bg is a surface, -fg is text on that surface (or on --bg), -border is its edge
	"--success-bg": { light: "oklch(0.95 0.05 150)", dark: "oklch(0.35 0.05 150)" },
	"--success-fg": { light: "oklch(0.35 0.15 150)", dark: "oklch(0.85 0.1 150)" },
	"--success-border": { light: "oklch(0.85 0.08 150)", dark: "oklch(0.45 0.07 150)" },
	"--error-bg": { light: "oklch(0.95 0.05 20)", dark: "oklch(0.35 0.05 20)" },
	"--error-fg": { light: "oklch(0.45 0.15 20)", dark: "oklch(0.85 0.1 20)" },
	"--error-border": { light: "oklch(0.86 0.07 20)", dark: "oklch(0.47 0.08 20)" },
	"--warning-bg": { light: "oklch(0.95 0.08 85)", dark: "oklch(0.35 0.08 85)" },
	"--warning-fg": { light: "oklch(0.45 0.15 85)", dark: "oklch(0.85 0.12 85)" },
	"--warning-border": { light: "oklch(0.85 0.1 85)", dark: "oklch(0.5 0.1 85)" },
	"--info-bg": { light: "oklch(0.95 0.05 240)", dark: "oklch(0.35 0.05 240)" },
	"--info-fg": { light: "oklch(0.4 0.15 240)", dark: "oklch(0.85 0.1 240)" },
	"--info-border": { light: "oklch(0.86 0.07 240)", dark: "oklch(0.46 0.07 240)" },
	"--neutral-bg": "var(--bg-alt)",
	"--neutral-fg": "var(--fg-subtle)",
	"--neutral-border": "var(--border)",

	// Overlays + focus
	"--scrim": { light: "oklch(20% 0.02 290 / 0.45)", dark: "oklch(10% 0.01 280 / 0.6)" },
	// Dark focus sits at the accent's lightness (80%) so a focused field's accent edge and the ring match.
	"--focus": { light: "oklch(55% 0.12 280)", dark: "oklch(80% 0.09 280)" },
	"--focus-ring": "0 0 0 2px var(--bg), 0 0 0 4px var(--focus)",
	"--opacity-disabled": "0.5",

	// Code surface
	"--code-bg": { light: "oklch(94% 0.012 290)", dark: "oklch(17% 0.015 280)" },
	"--code-fg": "var(--fg-muted)",
	"--code-border": "var(--border)",

	// Data visualisation (dark lifted ~15 L)
	"--chart-1": { light: "oklch(55% 0.14 275)", dark: "oklch(72% 0.12 275)" },
	"--chart-2": { light: "oklch(58% 0.1 190)", dark: "oklch(74% 0.1 190)" },
	"--chart-3": { light: "oklch(66% 0.14 75)", dark: "oklch(80% 0.13 80)" },
	"--chart-4": { light: "oklch(57% 0.16 15)", dark: "oklch(72% 0.14 15)" },
	"--chart-5": { light: "oklch(57% 0.13 150)", dark: "oklch(74% 0.12 150)" },
	"--chart-6": { light: "oklch(55% 0.13 320)", dark: "oklch(72% 0.12 320)" },

	// Typography
	"--font": '"neue-haas-grotesk-text", "Inter", Helvetica, sans-serif',
	"--font-mono": 'ui-monospace, "SF Mono", Menlo, monospace',
	"--font-semibold": "600",
	"--text-2xs": "0.6875rem",
	"--text-2xs-lh": "1rem",
	"--text-xs": "0.75rem",
	"--text-xs-lh": "1rem",
	"--text-sm": "0.875rem",
	"--text-sm-lh": "1.25rem",
	"--text-base": "1rem",
	"--text-base-lh": "1.5rem",
	"--text-lg": "1.125rem",
	"--text-lg-lh": "1.75rem",
	"--text-xl": "1.25rem",
	"--text-xl-lh": "1.75rem",
	"--text-2xl": "1.5rem",
	"--text-2xl-lh": "2rem",
	"--text-3xl": "1.875rem",
	"--text-3xl-lh": "2.25rem",
	"--text-4xl": "2.25rem",
	"--text-4xl-lh": "2.5rem",
	"--leading-normal": "1.5",

	// Spacing
	"--space-2xs": "0.125rem",
	"--space-xs": "0.25rem",
	"--space-sm": "0.375rem",
	"--space-ms": "0.5rem",
	"--space-md": "0.75rem",
	"--space-ml": "1rem",
	"--space-lg": "1.5rem",
	"--space-xl": "2.5rem",

	// Radius
	"--radius-sm": "0.125rem",
	"--radius": "0.25rem",
	"--radius-lg": "0.5rem",
	"--radius-full": "9999px",

	// Elevation
	"--shadow-sm": { light: "0 1px 2px rgb(0 0 0 / 0.06)", dark: "0 1px 2px rgb(0 0 0 / 0.2)" },
	"--shadow": { light: "0 1px 3px rgb(0 0 0 / 0.1)", dark: "0 1px 3px rgb(0 0 0 / 0.3)" },
	"--shadow-lg": { light: "0 10px 25px rgb(0 0 0 / 0.15)", dark: "0 10px 25px rgb(0 0 0 / 0.4)" },

	// Stacking
	"--z-base": "0",
	"--z-dropdown": "100",
	"--z-sticky": "200",
	"--z-overlay": "300",
	"--z-modal": "310",
	"--z-toast": "400",
	"--z-tooltip": "500",

	// Motion + interaction
	"--transition": "150ms ease",
	"--hover-filter": { light: "brightness(0.8)", dark: "brightness(1.2)" },
	// Touch hit-area size under pointer: coarse; 0px opts out
	"--tap-target": "2.75rem",
} as const satisfies Record<`--${string}`, TokenValue>;

export type TokenName = keyof typeof definitions;
export type Theme = "light" | "dark";
export type TokenMap = Record<TokenName, string>;

const names = Object.keys(definitions) as TokenName[];

const resolve = (theme: Theme): TokenMap => {
	const entries = names.map((name) => {
		const value: TokenValue = definitions[name];
		return [name, typeof value === "string" ? value : value[theme]] as const;
	});
	return Object.fromEntries(entries) as TokenMap;
};

/** Every token resolved per theme — the same data as `@f0rbit/ui/tokens.json`. */
export const tokens: Record<Theme, TokenMap> = { light: resolve("light"), dark: resolve("dark") };

/** Tokens whose dark value differs from light — the only ones the dark blocks redeclare. */
export const themedTokenNames: TokenName[] = names.filter((name) => typeof definitions[name] !== "string");

const declarations = (map: TokenMap, subset: TokenName[]) =>
	subset.map((name) => `\t${name}: ${map[name]};`).join("\n");

export const DARK_MEDIA_SELECTOR = ':root:not([data-theme="light"])';
export const DARK_ATTRIBUTE_SELECTOR = ':root[data-theme="dark"]';

/**
 * Renders `tokens.css`. The dark declarations are rendered once and reused verbatim
 * by both dark selectors, so the two blocks are byte-equal apart from the selector.
 */
export function renderTokensCss(): string {
	const dark = declarations(tokens.dark, themedTokenNames);
	return [
		"/* Generated from src/styles/tokens.ts by scripts/build-css.js. Do not edit. */",
		"@layer tokens {",
		`:root {\n${declarations(tokens.light, names)}\n}`,
		"",
		"/* Dark mode: system preference, unless explicitly light */",
		"@media (prefers-color-scheme: dark) {",
		`${DARK_MEDIA_SELECTOR} {\n${dark}\n}`,
		"}",
		"",
		"/* Explicit dark theme */",
		`${DARK_ATTRIBUTE_SELECTOR} {\n${dark}\n}`,
		"}",
		"",
	].join("\n");
}
