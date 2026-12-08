/**
 * Pure maths for MiniChart: tick selection, linear scales, nearest-point search
 * and number/date formatting. No DOM access, so every function is safe to call
 * during SSR and is unit-tested directly.
 */

export type Scale = {
	(value: number): number;
	invert: (position: number) => number;
};

const NICE_STEPS = [1, 1.5, 2, 2.5, 3, 5, 7.5, 10];

const roundFloat = (value: number): number => Number.parseFloat(value.toPrecision(12));

const ticksForStep = (min: number, max: number, step: number): number[] => {
	const first = Math.floor(roundFloat(min / step));
	const last = Math.ceil(roundFloat(max / step));
	const ticks: number[] = [];
	for (let i = first; i <= last; i++) ticks.push(roundFloat(i * step) + 0);
	return ticks;
};

const widenFlatDomain = (min: number, max: number): [number, number] => {
	if (min !== max) return [min, max];
	if (max === 0) return [0, 1];
	if (min > 0) return [0, max];
	return [min, 0];
};

/**
 * Up to `count` evenly spaced, human-friendly ticks covering [min, max].
 * The first tick is <= min and the last is >= max: niceTicks(0, 1450, 3) → [0, 750, 1500].
 */
export function niceTicks(min: number, max: number, count: number): number[] {
	const [lo, hi] = widenFlatDomain(Math.min(min, max), Math.max(min, max));
	const target = Math.max(2, Math.floor(count));
	const rawStep = (hi - lo) / (target - 1);
	const magnitude = 10 ** Math.floor(Math.log10(rawStep));
	for (let power = magnitude; power <= magnitude * 1000; power *= 10) {
		for (const multiplier of NICE_STEPS) {
			const step = roundFloat(multiplier * power);
			if (step < rawStep) continue;
			const ticks = ticksForStep(lo, hi, step);
			if (ticks.length <= target) return ticks;
		}
	}
	return [lo, hi];
}

/**
 * Two ticks hugging [min, max]: each end rounded outward to the order of magnitude of the
 * range, so a compact chart spends its height on the variation, not on the gap to zero.
 * fittedTicks(1160, 1450) → [1100, 1500].
 */
export function fittedTicks(min: number, max: number): [number, number] {
	const [lo, hi] = widenFlatDomain(Math.min(min, max), Math.max(min, max));
	const step = 10 ** Math.floor(Math.log10(hi - lo));
	return [
		roundFloat(Math.floor(roundFloat(lo / step)) * step) + 0,
		roundFloat(Math.ceil(roundFloat(hi / step)) * step) + 0,
	];
}

/** Maps [d0, d1] linearly onto [r0, r1]. A flat domain maps everything to the range midpoint. */
export function linearScale(domain: readonly [number, number], range: readonly [number, number]): Scale {
	const [d0, d1] = domain;
	const [r0, r1] = range;
	const flat = d0 === d1;
	const scale = (value: number): number => (flat ? (r0 + r1) / 2 : r0 + ((value - d0) / (d1 - d0)) * (r1 - r0));
	scale.invert = (position: number): number =>
		flat || r0 === r1 ? d0 : d0 + ((position - r0) / (r1 - r0)) * (d1 - d0);
	return scale;
}

/**
 * Index of the value in ascending `sorted_xs` closest to `x` (binary search, O(log n)).
 * An exact midpoint between two values resolves to the earlier one. Empty input → -1.
 */
export function nearestIndex(sorted_xs: readonly number[], x: number): number {
	if (sorted_xs.length === 0) return -1;
	let lo = 0;
	let hi = sorted_xs.length - 1;
	while (lo < hi) {
		const mid = (lo + hi) >> 1;
		if ((sorted_xs[mid] ?? 0) < x) lo = mid + 1;
		else hi = mid;
	}
	if (lo === 0) return 0;
	const before = sorted_xs[lo - 1] ?? 0;
	const after = sorted_xs[lo] ?? 0;
	return x - before <= after - x ? lo - 1 : lo;
}

const COMPACT_UNITS: readonly [number, string][] = [
	[1e9, "B"],
	[1e6, "M"],
	[1e3, "k"],
];

const trimDecimals = (value: number, digits: number): string => {
	const fixed = value.toFixed(digits);
	return fixed.includes(".") ? fixed.replace(/\.?0+$/, "") : fixed;
};

/** Short axis-friendly number: 1500 → "1.5k", 750 → "750", 2_000_000 → "2M". */
export function formatCompact(value: number): string {
	if (!Number.isFinite(value)) return String(value);
	const sign = value < 0 ? "-" : "";
	const abs = Math.abs(value);
	for (const [i, [unit, suffix]] of COMPACT_UNITS.entries()) {
		if (abs < unit) continue;
		const scaled = Number(trimDecimals(abs / unit, 1));
		const bigger = COMPACT_UNITS.at(i - 1);
		if (scaled >= 1000 && i > 0 && bigger) return `${sign}${trimDecimals(abs / bigger[0], 1)}${bigger[1]}`;
		return `${sign}${trimDecimals(abs / unit, 1)}${suffix}`;
	}
	return `${sign}${trimDecimals(abs, 2)}`;
}

/** Full-precision value with grouping: 1450 → "1,450". */
export function formatNumber(value: number): string {
	return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Day label in UTC (stable between server and client render): "24 nov". */
export function formatDay(ms: number): string {
	const date = new Date(ms);
	return `${String(date.getUTCDate())} ${MONTHS[date.getUTCMonth()]}`;
}

/** SVG path data ("M x y L x y …") for points already projected into plot coordinates. */
export function linePath(points: readonly (readonly [number, number])[]): string {
	return points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${String(roundFloat(x))} ${String(roundFloat(y))}`).join(" ");
}

/** Closed area under a projected line down to `baseline`. */
export function areaPath(points: readonly (readonly [number, number])[], baseline: number): string {
	const first = points.at(0);
	const last = points.at(-1);
	if (!first || !last) return "";
	const base = String(baseline);
	return `${linePath(points)} L${String(roundFloat(last[0]))} ${base} L${String(roundFloat(first[0]))} ${base}Z`;
}
