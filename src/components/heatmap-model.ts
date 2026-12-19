/**
 * Pure maths for CalendarHeatmap: week columns aligned to an explicit week start, quantile
 * level thresholds and level assignment. No DOM and no ambient clock reads — everything
 * decodes through UTC day numbers, so a DST boundary in any timezone cannot shift a cell and
 * server and client compute the identical grid.
 */
import { compareIso, parseIsoDate, weekdayOf, type IsoDate } from "./calendar-date";

const MS_PER_DAY = 86_400_000;

const dayNumberOf = (iso: IsoDate): number => {
	const parsed = parseIsoDate(iso);
	return parsed ? Date.UTC(parsed.year, parsed.month - 1, parsed.day) / MS_PER_DAY : Number.NaN;
};

const isoOf = (days: number): IsoDate => new Date(days * MS_PER_DAY).toISOString().slice(0, 10);

/**
 * The heatmap's week columns: 7-day columns from the week containing `start` through the week
 * containing `end`, aligned to `week_starts_on` (0 = Sunday … 6 = Saturday). Leading and
 * trailing cells outside [start, end] are real dates and stay in the grid — the component
 * renders them as voids. An end before the start yields no columns.
 */
export function heatmapWeeks(start: IsoDate, end: IsoDate, week_starts_on: number): readonly (readonly IsoDate[])[] {
	const first = dayNumberOf(start) - ((weekdayOf(start) - week_starts_on + 7) % 7);
	const last = dayNumberOf(end) - ((weekdayOf(end) - week_starts_on + 7) % 7) + 6;
	const columnCount = Math.round((last - first + 1) / 7);
	return Array.from({ length: columnCount }, (_week, column) =>
		Array.from({ length: 7 }, (_day, day) => isoOf(first + column * 7 + day)),
	);
}

/**
 * Default level thresholds: quantiles of the NON-ZERO values, `levels - 1` of them, ascending
 * (floor method: `sorted[floor(k · n / levels)]`). Zeros and missing dates are excluded — zero
 * means "no activity", which always maps to level 0 and must not drag the quantiles down.
 */
export function quantileThresholds(values: Readonly<Record<IsoDate, number>>, levels = 4): number[] {
	const levelCount = Math.max(1, Math.floor(levels));
	const sorted = Object.values(values)
		.filter((value) => Number.isFinite(value) && value > 0)
		.toSorted((a, b) => a - b);
	const count = sorted.length;
	if (count === 0) return [];
	return Array.from({ length: levelCount - 1 }, (_threshold, step) => {
		const index = Math.min(Math.floor(((step + 1) * count) / levelCount), count - 1);
		return sorted.at(index) ?? 0;
	});
}

/** Level 0 is "no activity"; a positive value sits above every threshold ≤ its value. */
export function levelOf(value: number, thresholds: readonly number[]): number {
	if (!Number.isFinite(value) || value <= 0) return 0;
	let level = 1;
	for (const threshold of thresholds) if (threshold <= value) level += 1;
	return level;
}

/** True when `iso` lies outside the closed [start, end] range (a void cell). */
export function isOutsideRange(iso: IsoDate, start: IsoDate, end: IsoDate): boolean {
	return compareIso(iso, start) < 0 || compareIso(iso, end) > 0;
}
