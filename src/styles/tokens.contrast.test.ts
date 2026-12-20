/**
 * WCAG 2.x contrast for every documented token pair, computed from `tokens.ts`
 * with the audit's maths: OKLCH → OKLab → linear sRGB, gamut-clipped per channel.
 * `var()` and `color-mix(in oklab|oklch, …)` are resolved here, and translucent
 * results are composited over their surface in gamma-encoded sRGB (what browsers do).
 *
 * Text pairs must reach 4.5:1, UI boundaries (control edges, focus) 3:1.
 */
import { describe, expect, test } from "bun:test";
import { type Theme, type TokenMap, tokens } from "./tokens";

type Lab = { l: number; a: number; b: number; alpha: number };
type Rgb = { r: number; g: number; b: number };
type Palette = Record<string, string>;

const TRANSPARENT: Lab = { l: 0, a: 0, b: 0, alpha: 0 };
/** Anything unresolvable (unknown token, cycle, unsupported syntax) poisons the ratio to NaN, which fails every threshold. */
const INVALID: Lab = { l: Number.NaN, a: Number.NaN, b: Number.NaN, alpha: 1 };

/** Splits on top-level commas only (commas inside nested parens stay put). */
function splitArgs(input: string): string[] {
	const parts: string[] = [];
	let depth = 0;
	let current = "";
	for (const ch of input) {
		if (ch === "(") depth += 1;
		if (ch === ")") depth -= 1;
		if (ch === "," && depth === 0) {
			parts.push(current.trim());
			current = "";
			continue;
		}
		current += ch;
	}
	parts.push(current.trim());
	return parts;
}

const parseNumber = (raw: string, percent_scale: number): number =>
	raw.endsWith("%") ? (Number.parseFloat(raw) / 100) * percent_scale : Number.parseFloat(raw);

function parseOklch(value: string): Lab {
	const inner = /^oklch\((.*)\)$/.exec(value)?.at(1);
	if (inner === undefined) return INVALID;
	const parts = inner.split("/").map((part) => part.trim());
	const channels = (parts.at(0) ?? "").split(/\s+/);
	const l = parseNumber(channels.at(0) ?? "", 1);
	const c = parseNumber(channels.at(1) ?? "", 0.4);
	const h = (Number.parseFloat(channels.at(2) ?? "") * Math.PI) / 180;
	const alphaRaw = parts.at(1);
	const alpha = alphaRaw === undefined ? 1 : parseNumber(alphaRaw, 1);
	return { l, a: c * Math.cos(h), b: c * Math.sin(h), alpha };
}

const chroma = (c: Lab) => Math.hypot(c.a, c.b);
const hue = (c: Lab) => Math.atan2(c.b, c.a);

/** `color-mix()` with premultiplied alpha, per CSS Color 5. oklch mixes hue on the shorter arc. */
function mix(space: "oklab" | "oklch", first: Lab, p1: number, second: Lab, p2: number): Lab {
	const total = p1 + p2;
	const w1 = p1 / total;
	const w2 = p2 / total;
	const alpha = first.alpha * w1 + second.alpha * w2;
	const scale = total < 1 ? total : 1;
	if (alpha === 0) return { ...TRANSPARENT };
	const premul = (pick: (c: Lab) => number) =>
		(pick(first) * first.alpha * w1 + pick(second) * second.alpha * w2) / alpha;
	if (space === "oklab") {
		return { l: premul((c) => c.l), a: premul((c) => c.a), b: premul((c) => c.b), alpha: alpha * scale };
	}
	// a fully transparent (or achromatic) side has a powerless hue: take the other side's
	const h1 = first.alpha === 0 || chroma(first) < 1e-9 ? hue(second) : hue(first);
	const h2 = second.alpha === 0 || chroma(second) < 1e-9 ? h1 : hue(second);
	let delta = h2 - h1;
	if (delta > Math.PI) delta -= 2 * Math.PI;
	if (delta < -Math.PI) delta += 2 * Math.PI;
	const h = h1 + delta * w2;
	const c = premul(chroma);
	return { l: premul((col) => col.l), a: c * Math.cos(h), b: c * Math.sin(h), alpha: alpha * scale };
}

function resolveColor(value: string, palette: Palette, depth = 0): Lab {
	if (depth > 10) return INVALID;
	const trimmed = value.trim();
	if (trimmed === "transparent") return { ...TRANSPARENT };
	const ref = /^var\((--[\w-]+)\)$/.exec(trimmed)?.at(1);
	if (ref !== undefined) {
		const target = Object.hasOwn(palette, ref) ? palette[ref] : undefined;
		return target === undefined ? INVALID : resolveColor(target, palette, depth + 1);
	}
	const mixArgs = /^color-mix\((.*)\)$/.exec(trimmed)?.at(1);
	if (mixArgs !== undefined) {
		const args = splitArgs(mixArgs);
		const space = (args.at(0) ?? "").replace(/^in\s+/, "");
		if (space !== "oklab" && space !== "oklch") return INVALID;
		const operand = (raw: string) => {
			const match = /^(.*?)(?:\s+([\d.]+)%)?$/.exec(raw);
			const pct = match?.at(2);
			return {
				color: resolveColor(match?.at(1) ?? raw, palette, depth + 1),
				pct: pct === undefined ? null : Number(pct) / 100,
			};
		};
		const a = operand(args.at(1) ?? "");
		const b = operand(args.at(2) ?? "");
		const p1 = a.pct ?? (b.pct === null ? 0.5 : 1 - b.pct);
		const p2 = b.pct ?? 1 - p1;
		return mix(space, a.color, p1, b.color, p2);
	}
	return parseOklch(trimmed);
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

function toLinearSrgb(c: Lab): Rgb {
	const l = (c.l + 0.3963377774 * c.a + 0.2158037573 * c.b) ** 3;
	const m = (c.l - 0.1055613458 * c.a - 0.0638541728 * c.b) ** 3;
	const s = (c.l - 0.0894841775 * c.a - 1.291485548 * c.b) ** 3;
	return {
		r: clamp01(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
		g: clamp01(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
		b: clamp01(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
	};
}

const encode = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
const decode = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);

/** Opaque linear sRGB of `top` painted over `bottom` (alpha compositing in gamma space). */
function composite(top: Lab, bottom: Rgb): Rgb {
	const t = toLinearSrgb(top);
	const over = (fg: number, bg: number) => decode(top.alpha * encode(fg) + (1 - top.alpha) * encode(bg));
	return { r: over(t.r, bottom.r), g: over(t.g, bottom.g), b: over(t.b, bottom.b) };
}

const luminance = (c: Rgb) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** A surface is a stack of layers, bottom first (`["--bg", "--primary-tint-hover"]`). */
function surface(layers: readonly string[], palette: Palette): Rgb {
	return layers.reduce<Rgb>((under, layer) => composite(resolveColor(layer, palette), under), {
		r: 1,
		g: 1,
		b: 1,
	});
}

export function contrastRatio(fg: string, layers: readonly string[], palette: Palette): number {
	const bg = surface(layers, palette);
	const text = composite(resolveColor(fg, palette), bg);
	const [x, y] = [luminance(text), luminance(bg)];
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

type Pair = { name: string; fg: string; on: readonly string[]; min: 4.5 | 3 };

const TEXT = 4.5;
const UI = 3;
const v = (name: string) => `var(${name})`;
/** `on` layers are token names (`--bg`) or literal colour expressions. */
const asColor = (layer: string) => (layer.startsWith("--") ? v(layer) : layer);
const toneBody = (tone: string) => `color-mix(in oklab, var(--${tone}-fg) 70%, var(--fg-muted))`;
const tones = ["success", "error", "warning", "info", "neutral"] as const;

export const documentedPairs: Pair[] = [
	...(["--fg", "--fg-muted", "--fg-subtle", "--fg-faint"] as const).flatMap((fg) => [
		{ name: `${fg} on --bg`, fg: v(fg), on: ["--bg"], min: TEXT } as const,
		{ name: `${fg} on --bg-alt`, fg: v(fg), on: ["--bg-alt"], min: TEXT } as const,
	]),
	...tones.flatMap((tone) => [
		{ name: `--${tone}-fg on --${tone}-bg`, fg: v(`--${tone}-fg`), on: [`--${tone}-bg`], min: TEXT } as const,
		{ name: `--${tone}-fg on --bg`, fg: v(`--${tone}-fg`), on: ["--bg"], min: TEXT } as const,
		{ name: `banner body (70% oklab) on --${tone}-bg`, fg: toneBody(tone), on: [`--${tone}-bg`], min: TEXT } as const,
		{
			name: `banner primary hover label --fg on --${tone}-bg + 8% tone`,
			fg: v("--fg"),
			on: [`--${tone}-bg`, `color-mix(in oklch, var(--${tone}-fg) 8%, transparent)`],
			min: TEXT,
		} as const,
		{
			name: `banner primary edge --${tone}-fg vs --${tone}-bg`,
			fg: v(`--${tone}-fg`),
			on: [`--${tone}-bg`],
			min: UI,
		} as const,
	]),
	{ name: "--accent on --bg", fg: v("--accent"), on: ["--bg"], min: TEXT },
	{ name: "--accent on --bg-alt", fg: v("--accent"), on: ["--bg-alt"], min: TEXT },
	{ name: "primary label at rest (--accent on --bg)", fg: v("--accent"), on: ["--bg"], min: TEXT },
	{ name: "primary label hover (--fg on 8% wash)", fg: v("--fg"), on: ["--bg", "--primary-tint-hover"], min: TEXT },
	{ name: "primary label active (--fg on 14% wash)", fg: v("--fg"), on: ["--bg", "--primary-tint-active"], min: TEXT },
	{ name: "--accent on 8% wash", fg: v("--accent"), on: ["--bg", "--primary-tint-hover"], min: TEXT },
	{ name: "--accent on 14% wash", fg: v("--accent"), on: ["--bg", "--primary-tint-active"], min: TEXT },
	// NavList's count on the current row: --fg-faint computes to ~4.51:1 on --bg + 14% wash in light —
	// too marginal to document — so nav-list.css moves the count to --fg-subtle on the current row.
	{
		name: "nav count (--fg-subtle) on current row (--bg + 14% wash)",
		fg: v("--fg-subtle"),
		on: ["--bg", "--primary-tint-active"],
		min: TEXT,
	},
	{ name: "nav count (--fg-subtle) on hovered row (--bg-alt)", fg: v("--fg-subtle"), on: ["--bg-alt"], min: TEXT },
	{
		name: "accent badge label (--accent on --bg + 10% accent tint)",
		fg: v("--accent"),
		on: ["--bg", "color-mix(in oklch, var(--accent) 10%, transparent)"],
		min: TEXT,
	},
	// #32 pressed Button: the latched :active wash in the button's tone. Untoned buttons
	// resolve to --accent, which the existing "--accent on 14% wash" pair already covers
	// (--primary-tint-active is exactly that 14% mix); the 18% pressed-hover mix is new.
	...tones
		.filter((tone) => tone !== "neutral")
		.flatMap((tone) =>
			([14, 18] as const).map(
				(pct) =>
					({
						name: `pressed ${tone} label (--${tone}-fg on --bg + ${String(pct)}% ${tone} wash)`,
						fg: v(`--${tone}-fg`),
						on: ["--bg", `color-mix(in oklch, var(--${tone}-fg) ${String(pct)}%, transparent)`],
						min: TEXT,
					}) as const,
			),
		),
	{
		name: "pressed accent label (--accent on --bg + 18% accent wash)",
		fg: v("--accent"),
		on: ["--bg", "color-mix(in oklch, var(--accent) 18%, transparent)"],
		min: TEXT,
	},
	{ name: "--code-fg on --code-bg", fg: v("--code-fg"), on: ["--code-bg"], min: TEXT },
	{ name: "primary edge --accent vs --bg", fg: v("--accent"), on: ["--bg"], min: UI },
	{ name: "primary edge --accent vs --bg-alt", fg: v("--accent"), on: ["--bg-alt"], min: UI },
	{ name: "checkbox border (--fg-faint) vs --bg", fg: v("--fg-faint"), on: ["--bg"], min: UI },
	{ name: "checkbox border (--fg-faint) vs its --bg-alt fill", fg: v("--fg-faint"), on: ["--bg-alt"], min: UI },
	{ name: "field text --fg on --field-bg over --bg", fg: v("--fg"), on: ["--bg", "--field-bg"], min: TEXT },
	{ name: "field text --fg on --field-bg over --bg-alt", fg: v("--fg"), on: ["--bg-alt", "--field-bg"], min: TEXT },
	{
		name: "field placeholder --fg-faint on --field-bg over --bg",
		fg: v("--fg-faint"),
		on: ["--bg", "--field-bg"],
		min: TEXT,
	},
	{ name: "field focus edge --accent vs --field-bg over --bg", fg: v("--accent"), on: ["--bg", "--field-bg"], min: UI },
	{ name: "--focus vs --bg", fg: v("--focus"), on: ["--bg"], min: UI },
	{ name: "--focus vs --bg-alt", fg: v("--focus"), on: ["--bg-alt"], min: UI },
	// Splitter: the gutter's --focus edges while the gutter is active (14% wash on --bg-alt).
	{
		name: "splitter focus edge (--focus) on active gutter (--bg-alt + 14% wash)",
		fg: v("--focus"),
		on: ["--bg-alt", "--primary-tint-active"],
		min: UI,
	},
	// Calendar: the today cell's inset 1px ring is --fg-faint and may sit on the selected cell.
	{
		name: "today ring (--fg-faint) on selected cell (--bg + 14% wash)",
		fg: v("--fg-faint"),
		on: ["--bg", "--primary-tint-active"],
		min: UI,
	},
	// FileDrop: the hint is --fg-faint and survives the drag tint while a file is dragged over the row.
	{
		name: "file-drop dragging hint (--fg-faint) on drag tint (--bg + 8% wash)",
		fg: v("--fg-faint"),
		on: ["--bg", "--primary-tint-hover"],
		min: TEXT,
	},
	// DataTable 2:B: a selected row's checkbox (--accent box) and cell text (--fg-muted) sit on the
	// selected-row tint. The ~1.6:1 inactive sort arrows (1:B) are decorative (owner decision Q8,
	// 2026-12-18) and deliberately NOT a documented pair.
	{
		name: "selected-row checkbox (--accent) vs --bg + --primary-tint-active",
		fg: v("--accent"),
		on: ["--bg", "--primary-tint-active"],
		min: UI,
	},
	{
		name: "selected-row text (--fg-muted) on --bg + --primary-tint-active",
		fg: v("--fg-muted"),
		on: ["--bg", "--primary-tint-active"],
		min: TEXT,
	},
	{ name: "progress fill --accent vs --border track", fg: v("--accent"), on: ["--border"], min: UI },
	{ name: "progress fill --success-fg vs --border track", fg: v("--success-fg"), on: ["--border"], min: UI },
	{ name: "progress fill --warning-fg vs --border track", fg: v("--warning-fg"), on: ["--border"], min: UI },
	{ name: "progress fill --error-fg vs --border track", fg: v("--error-fg"), on: ["--border"], min: UI },
	{ name: "progress fill --info-fg vs --border track", fg: v("--info-fg"), on: ["--border"], min: UI },
	{ name: "progress fill --neutral-fg vs --border track", fg: v("--neutral-fg"), on: ["--border"], min: UI },
	// Tier 3 JsonTree: tone words on a focused/hovered row surface.
	{ name: "--success-fg on --bg-alt", fg: v("--success-fg"), on: ["--bg-alt"], min: TEXT },
	{ name: "--info-fg on --bg-alt", fg: v("--info-fg"), on: ["--bg-alt"], min: TEXT },
	{ name: "--warning-fg on --bg-alt", fg: v("--warning-fg"), on: ["--bg-alt"], min: TEXT },
	// Tier 3 LogViewer: the gutter/time (--fg-faint) and level words sit on --code-bg.
	{ name: "--fg-faint on --code-bg", fg: v("--fg-faint"), on: ["--code-bg"], min: TEXT },
	{ name: "--info-fg on --code-bg", fg: v("--info-fg"), on: ["--code-bg"], min: TEXT },
	{ name: "--warning-fg on --code-bg", fg: v("--warning-fg"), on: ["--code-bg"], min: TEXT },
	{ name: "--error-fg on --code-bg", fg: v("--error-fg"), on: ["--code-bg"], min: TEXT },
	// LogViewer's <mark>: --code-fg on the 16% --info-fg oklab wash over --code-bg
	// (10.38 / 8.61), measured with the file's own maths.
	{
		name: "log mark --code-fg on --code-bg + 16% info wash",
		fg: v("--code-fg"),
		on: ["--code-bg", "color-mix(in oklab, var(--info-fg) 16%, transparent)"],
		min: TEXT,
	},
	// Tier 3 DiffView: the tone washes fully cover the row over --code-bg, so line text is
	// --code-fg on the composite; toned-row line numbers take the tone -fg (--fg-faint fails
	// 4.5:1 on the dark washes) and are covered by the existing tone -fg on -bg pairs; the fold
	// row is --fg-faint on a 3% fg wash over --code-bg.
	{
		name: "diff line text (--code-fg) on --code-bg + --success-bg",
		fg: v("--code-fg"),
		on: ["--code-bg", "--success-bg"],
		min: TEXT,
	},
	{
		name: "diff line text (--code-fg) on --code-bg + --error-bg",
		fg: v("--code-fg"),
		on: ["--code-bg", "--error-bg"],
		min: TEXT,
	},
	{
		name: "diff fold text (--fg-faint) on --code-bg + 3% fg wash",
		fg: v("--fg-faint"),
		on: ["--code-bg", "color-mix(in oklab, var(--fg) 3%, transparent)"],
		min: TEXT,
	},
	// DiffView header stats sit on the --bg-alt header; --success-fg on --bg-alt is above.
	{ name: "--error-fg on --bg-alt", fg: v("--error-fg"), on: ["--bg-alt"], min: TEXT },
	// Tier 3 CalendarHeatmap (1.2.0): the top ramp level is the --accent fill itself and must read
	// as a boundary against the page surface, in both themes (look decision 9:A).
	{ name: "heatmap top level (--accent) vs --bg", fg: v("--accent"), on: ["--bg"], min: UI },
	// OverlapFinder (1.3.0): the proposal's time pill is --accent-fg text on an --accent fill.
	{ name: "overlap proposal pill (--accent-fg on --accent)", fg: v("--accent-fg"), on: ["--accent"], min: TEXT },
	// ImpactPreview (1.3.0) [anchor: impact-preview]: header counts and label sit on --code-bg;
	// the detail/role "dim" is --code-fg at 75% over each line's surface (never opacity).
	{ name: "impact header --success-fg on --code-bg", fg: v("--success-fg"), on: ["--code-bg"], min: TEXT },
	{ name: "impact header --fg-subtle on --code-bg", fg: v("--fg-subtle"), on: ["--code-bg"], min: TEXT },
	{
		name: "impact dim (--code-fg 75%) on --code-bg + --success-bg",
		fg: "color-mix(in oklab, var(--code-fg) 75%, transparent)",
		on: ["--code-bg", "--success-bg"],
		min: TEXT,
	},
	{
		name: "impact dim (--code-fg 75%) on --code-bg + --error-bg",
		fg: "color-mix(in oklab, var(--code-fg) 75%, transparent)",
		on: ["--code-bg", "--error-bg"],
		min: TEXT,
	},
	{
		name: "impact dim (--code-fg 75%) on --code-bg",
		fg: "color-mix(in oklab, var(--code-fg) 75%, transparent)",
		on: ["--code-bg"],
		min: TEXT,
	},
	// SettingTrace (1.3.0): the source row's Set by text on the row's current-state tint.
	{
		name: "setting-trace set-by (--fg-subtle) on --bg + --primary-tint-active",
		fg: v("--fg-subtle"),
		on: ["--bg", "--primary-tint-active"],
		min: TEXT,
	},
	// OtpInput (1.3.0): the error digits. The error EDGE (--error-border, ~1.5:1) is decorative by owner
	// decision Q6 and is deliberately NOT a pair; the error is carried by aria-invalid + visible text.
	{
		name: "otp error digits --error-fg on --field-bg over --bg",
		fg: v("--error-fg"),
		on: ["--bg", "--field-bg"],
		min: TEXT,
	},
];

export type Finding = { theme: Theme; pair: string; ratio: number; min: number; pass: boolean };

export function checkPalette(palettes: Record<Theme, Palette>, pairs: readonly Pair[] = documentedPairs): Finding[] {
	return (["light", "dark"] as const).flatMap((theme) =>
		pairs.map((pair) => {
			const ratio = contrastRatio(pair.fg, pair.on.map(asColor), palettes[theme]);
			return { theme, pair: pair.name, ratio, min: pair.min, pass: ratio >= pair.min };
		}),
	);
}

const palettes: Record<Theme, TokenMap> = tokens;

describe("token contrast", () => {
	const findings = checkPalette(palettes);

	test("every documented pair meets its threshold in both themes", () => {
		const failures = findings
			.filter((f) => !f.pass)
			.map((f) => `${f.theme} ${f.pair}: ${f.ratio.toFixed(2)}:1 < ${String(f.min)}`);
		expect(failures).toEqual([]);
	});

	test("covers every pair in both themes, each resolving to a real ratio", () => {
		expect(findings.length).toBe(documentedPairs.length * 2);
		expect(findings.filter((f) => !Number.isFinite(f.ratio)).map((f) => f.pair)).toEqual([]);
	});

	test("an unresolvable colour fails instead of passing silently", () => {
		const broken = checkPalette(palettes, [{ name: "missing token", fg: "var(--nope)", on: ["--bg"], min: 3 }]);
		expect(broken.every((f) => !f.pass)).toBe(true);
	});

	test("matches the audit's published ratios (same maths)", () => {
		const ratio = (theme: Theme, fg: string, on: string[]) => contrastRatio(fg, on, palettes[theme]);
		expect(ratio("light", v("--fg"), [v("--bg")])).toBeCloseTo(19.14, 1);
		expect(ratio("dark", v("--fg-muted"), [v("--bg")])).toBeCloseTo(11.18, 1);
		expect(ratio("light", v("--accent"), [v("--bg")])).toBeCloseTo(6.53, 1);
		expect(ratio("dark", v("--fg-faint"), [v("--bg-alt")])).toBeCloseTo(5.21, 1);
	});

	test("fails on regression: dark --fg-faint at 60% drops to ~3.80:1 on --bg-alt", () => {
		const regressed: Record<Theme, Palette> = {
			light: { ...palettes.light },
			dark: { ...palettes.dark, "--fg-faint": "oklch(60% 0.03 290)" },
		};
		const regressedFindings = checkPalette(regressed);
		const faint = regressedFindings.find((f) => f.theme === "dark" && f.pair === "--fg-faint on --bg-alt");
		expect(faint?.ratio).toBeCloseTo(3.8, 1);
		expect(faint?.pass).toBe(false);
		expect(regressedFindings.some((f) => !f.pass)).toBe(true);
	});

	// The outline card edge is decorative (the card's content carries the meaning), so it isn't held
	// to the 3:1 UI bar. It must still visibly separate a card from the page in light mode, where
	// --border alone (~1.19:1) faded into --bg: at least 1.4:1, and clearly above --border.
	test("light outline card border separates from --bg (decorative, ≥ 1.4:1, above --border)", () => {
		const card = contrastRatio(v("--border-card"), [v("--bg")], palettes.light);
		const border = contrastRatio(v("--border"), [v("--bg")], palettes.light);
		expect(card).toBeGreaterThanOrEqual(1.4);
		expect(card - border).toBeGreaterThanOrEqual(0.2);
	});

	// Light fields are transparent, so the edge alone marks the control: a UI boundary at 3:1 on the
	// surfaces a field sits on. Dark keeps its --bg-alt fill and --border edge (unchanged in 0.2.5).
	test("light field edge is a 3:1 boundary on --bg and --bg-alt, and hover is stronger", () => {
		const edge = (token: string, on: string) => contrastRatio(v(token), [v(on)], palettes.light);
		expect(palettes.light["--field-bg"]).toBe("transparent");
		expect(edge("--field-border", "--bg")).toBeGreaterThanOrEqual(UI);
		expect(edge("--field-border", "--bg-alt")).toBeGreaterThanOrEqual(UI);
		expect(edge("--field-border-hover", "--bg")).toBeGreaterThan(edge("--field-border", "--bg"));
	});

	test("dark fields keep the --bg-alt fill and --border edge", () => {
		expect(palettes.dark["--field-bg"]).toBe("var(--bg-alt)");
		expect(palettes.dark["--field-border"]).toBe("var(--border)");
		expect(palettes.dark["--field-border-hover"]).toBe("var(--border)");
	});

	test("dark accent is the brighter 0.2.5 value", () => {
		expect(palettes.dark["--accent"]).toBe("oklch(80% 0.04 280)");
		expect(contrastRatio(v("--accent"), [v("--bg")], palettes.dark)).toBeCloseTo(9.44, 1);
	});

	test("dark outline card border stays --border", () => {
		expect(palettes.dark["--border-card"]).toBe("var(--border)");
	});

	test("reads tokens.ts, not a stale copy: the shipped dark --fg-faint is the fixed value", () => {
		expect(palettes.dark["--fg-faint"]).not.toBe("oklch(60% 0.03 290)");
	});
});

if (process.env.CONTRAST_REPORT === "1") {
	for (const f of checkPalette(palettes)) {
		process.stdout.write(
			`${f.theme}\t${f.pair}\t${f.ratio.toFixed(2)}\t${String(f.min)}\t${f.pass ? "pass" : "FAIL"}\n`,
		);
	}
}
