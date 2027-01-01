/**
 * Pure time-axis maths shared by Waterfall (durations) and OverlapFinder (wall
 * clock). No DOM access and no ambient clock reads — every formatter is
 * arithmetic on numbers the caller passes, so a server and a client render
 * identical labels (AD4). `zoneOffsetMinutes` is the only Intl call; resolve
 * offsets once (loader or server) and pass numbers down.
 */

import { niceTicks } from "./mini-chart-scale";

/** `ms` instants or trace-relative times: `readonly [start, end]`. */
export type TimeRange = readonly [start: number, end: number];

export type ClockStepMinutes = 60 | 120 | 180 | 240 | 360;

export type AxisTick = {
	/** Tick position in the input's own unit (ms for both tick builders). */
	at: number;
	/** Position within the range, clamped to 0–100. */
	percent: number;
	/** Locale-free label, already formatted. */
	label: string;
	/** Alignment hint for the label at the range's ends. */
	edge: "start" | "end" | null;
};

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

const round2 = (value: number): number => Math.round(value * 100) / 100;

const trimDecimals = (value: number, digits: number): string => {
	const fixed = value.toFixed(digits);
	return fixed.includes(".") ? fixed.replace(/\.?0+$/, "") : fixed;
};

const pad2 = (value: number): string => String(value).padStart(2, "0");

/** Clamped 0–100 position of `t` within `range`, rounded to 4 decimals so inline CSS vars stay short. A flat range puts `t <= start` at 0 and anything above it at 100. */
export function axisPercent(t: number, range: TimeRange): number {
	const [start, end] = range;
	if (t <= start) return 0;
	if (t >= end) return 100;
	return Number((((t - start) / (end - start)) * 100).toFixed(4));
}

/**
 * A span's intersection with `range` as `start`/`size` percents, clipped at both
 * edges. `null` = nothing to draw: the span is fully outside (or empty at the
 * boundary), so a consumer skips the bar entirely.
 */
export function spanPercent(span: TimeRange, range: TimeRange): { start: number; size: number } | null {
	const lo = Math.max(span[0], range[0]);
	const hi = Math.min(span[1], range[1]);
	if (hi <= lo) return null;
	return { start: axisPercent(lo, range), size: Number((((hi - lo) / (range[1] - range[0])) * 100).toFixed(4)) };
}

/** Locale-free duration: "0 ms", "182 ms", "1.24 s", "2 m 5 s", "1 h 30 m". */
export function formatDuration(ms: number): string {
	const clamped = Math.max(0, Math.round(ms));
	if (clamped < 1000) return `${String(clamped)} ms`;
	const secondsTotal = round2(clamped / 1000);
	if (secondsTotal < 60) return `${trimDecimals(secondsTotal, 2)} s`;
	const seconds = Math.round(clamped / 1000);
	const minutesTotal = Math.floor(seconds / 60);
	if (minutesTotal < 60) {
		const rest = seconds % 60;
		return rest === 0 ? `${String(minutesTotal)} m` : `${String(minutesTotal)} m ${String(rest)} s`;
	}
	const hours = Math.floor(minutesTotal / 60);
	const minutes = minutesTotal % 60;
	return minutes === 0 ? `${String(hours)} h` : `${String(hours)} h ${String(minutes)} m`;
}

/** The finest step `formatDuration` can state for a duration of this size. */
const resolutionOf = (ms: number): number => {
	if (ms < 1000) return 1;
	if (ms < 60_000) return 10;
	if (ms < 3_600_000) return 1000;
	return MS_PER_MINUTE;
};

/** An inner tick closer to an edge than this (percent, or half a step) crowds it. */
const EDGE_GAP = 8;

const tickAt = (at: number, range: TimeRange, edge: AxisTick["edge"]): AxisTick => ({
	at,
	percent: axisPercent(at, range),
	label: formatDuration(at),
	edge,
});

/**
 * Duration ticks labelled with `formatDuration`: the range's own start and end on the edges,
 * and `niceTicks` values strictly between them. No tick is moved to fit, so an inner value
 * is dropped when its label cannot state it exactly, repeats an edge label or crowds an
 * edge. A flat or reversed range has its start tick alone.
 */
export function durationTicks(range: TimeRange, count = 5): AxisTick[] {
	const [start, end] = range;
	const first = tickAt(start, range, "start");
	if (!(end > start)) return [first];
	const last = tickAt(end, range, "end");
	// Step in the end label's own unit, so hour-long ranges land on whole minutes.
	const unit = resolutionOf(end);
	const values = niceTicks(start / unit, end / unit, count).map((value) => Number((value * unit).toPrecision(12)));
	const step = (((values.at(1) ?? end) - (values.at(0) ?? start)) / (end - start)) * 100;
	const gap = Math.min(EDGE_GAP, step / 2);
	const inner = values
		.filter((at) => at > start && at < end && at >= 0 && at % resolutionOf(at) === 0)
		.map((at) => tickAt(at, range, null))
		.filter((tick) => tick.percent >= gap && tick.percent <= 100 - gap)
		.filter((tick) => tick.label !== first.label && tick.label !== last.label);
	return [first, ...inner, last];
}

/**
 * Wall-clock ticks aligned in `offset_minutes` (a lane's UTC offset, resolved
 * once via `zoneOffsetMinutes`). Ticks land on step-aligned local wall times,
 * so labels are two-digit local hours; a tick on the range end at local 00:00
 * is labelled "24" instead of "00". The first and last ticks get edges.
 */
export function clockTicks(range: TimeRange, step: ClockStepMinutes, offset_minutes = 0): AxisTick[] {
	const shift = offset_minutes * MS_PER_MINUTE;
	const stepMs = step * MS_PER_MINUTE;
	const startLocal = range[0] + shift;
	const endLocal = range[1] + shift;
	let at_local = Math.ceil(startLocal / stepMs) * stepMs;
	if (at_local < startLocal) at_local += stepMs;

	const marks: { at: number; label: string }[] = [];
	while (at_local <= endLocal) {
		const at = at_local - shift;
		const minuteOfDay = (((at_local % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY) / MS_PER_MINUTE;
		const atEnd = at === range[1];
		marks.push({
			at,
			label: minuteOfDay === 0 && atEnd ? "24" : pad2(Math.floor(minuteOfDay / 60)),
		});
		at_local += stepMs;
	}
	return marks.map(
		(mark, i): AxisTick => ({
			at: mark.at,
			percent: axisPercent(mark.at, range),
			label: mark.label,
			edge: i === 0 ? "start" : i === marks.length - 1 ? "end" : null,
		}),
	);
}

/** Wall-clock label "14:30" for an instant, shifted by `offset_minutes`. */
export function formatClock(t: number, offset_minutes = 0): string {
	const localMs = t + offset_minutes * MS_PER_MINUTE;
	const minuteOfDay = Math.floor((((localMs % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY) / MS_PER_MINUTE);
	return `${pad2(Math.floor(minuteOfDay / 60))}:${pad2(minuteOfDay % 60)}`;
}

/**
 * Calendar-day difference between two instants in `offset_minutes` local time:
 * -1 | 0 | 1 around a midnight crossing, from a lane's own clock.
 */
export function dayShift(t: number, reference: number, offset_minutes: number): number {
	const localDay = (ms: number): number => Math.floor((ms + offset_minutes * MS_PER_MINUTE) / MS_PER_DAY);
	return localDay(t) - localDay(reference);
}

/**
 * UTC offset of `time_zone` at `at`, in minutes (e.g. London in January → 0,
 * Adelaide in July → 570). The module's only Intl call, with an explicit
 * locale; an invalid `time_zone` throws RangeError (Intl's own contract).
 */
export function zoneOffsetMinutes(at: number, time_zone: string): number {
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone: time_zone,
		hourCycle: "h23",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
	}).formatToParts(at);
	const fields = new Map(
		parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value] as const),
	);
	const asUTC = Date.UTC(
		Number(fields.get("year") ?? "0"),
		Number(fields.get("month") ?? "1") - 1,
		Number(fields.get("day") ?? "1"),
		Number(fields.get("hour") ?? "0"),
		Number(fields.get("minute") ?? "0"),
		Number(fields.get("second") ?? "0"),
	);
	return Math.round((asUTC - at) / MS_PER_MINUTE);
}
