/**
 * Pure interval maths for OverlapFinder: who is free when, the shared windows, the first fit and a
 * lane's reading at a proposed slot. No DOM, no Intl, no clock — instants are `ms` numbers and
 * every offset is a resolved UTC-offset in minutes (see `zoneOffsetMinutes`). Axis geometry and
 * clock formatting stay in `time-axis.ts`.
 */

import { dayShift, formatClock, type TimeRange } from "./time-axis";

export type OverlapBusy = { start: number; end: number; label?: string };

export type OverlapLane = {
	id: string;
	name: string;
	avatarSrc?: string;
	/** "London": shown beside the local time, hidden when the container is narrow. */
	place?: string;
	/** The lane's UTC offset at the range, in minutes (resolve it once with `zoneOffsetMinutes`). */
	offsetMinutes: number;
	/** Working hours as instants; an overnight shift is one interval crossing midnight. */
	available: readonly TimeRange[];
	busy?: readonly OverlapBusy[];
	/** Listed under "optional" and never constrains the shared band. */
	optional?: boolean;
};

export type LaneState = "free" | "busy" | "off";

export type LaneReading = {
	/** The lane's own wall clock at the slot start, "09:30". */
	local: string;
	/** Calendar-day difference between the lane's clock and the axis clock: -1 | 0 | 1. */
	shift: number;
	state: LaneState;
};

const MS_PER_MINUTE = 60_000;

const asRange = (start: number, end: number): TimeRange => [start, end];

/** Sorted, non-empty, non-overlapping: touching and overlapping ranges merge. */
export const mergeRanges = (ranges: readonly TimeRange[]): TimeRange[] =>
	ranges
		.filter((range) => range[1] > range[0])
		.toSorted((a, b) => a[0] - b[0])
		.reduce<TimeRange[]>((merged, range) => {
			const last = merged.at(-1);
			if (last === undefined || range[0] > last[1]) return [...merged, range];
			return [...merged.slice(0, -1), asRange(last[0], Math.max(last[1], range[1]))];
		}, []);

/** Each range's intersection with `within`; ranges that miss it drop out (clipped, never wrapped). */
export const clipRanges = (ranges: readonly TimeRange[], within: TimeRange): TimeRange[] =>
	ranges.flatMap((range) => {
		const lo = Math.max(range[0], within[0]);
		const hi = Math.min(range[1], within[1]);
		return hi > lo ? [asRange(lo, hi)] : [];
	});

/** `from` minus every range in `cut`. */
export const subtractRanges = (from: readonly TimeRange[], cut: readonly TimeRange[]): TimeRange[] =>
	cut.reduce<TimeRange[]>(
		(left, hole) =>
			left.flatMap((range) =>
				hole[1] <= range[0] || hole[0] >= range[1]
					? [range]
					: [asRange(range[0], hole[0]), asRange(hole[1], range[1])].filter((piece) => piece[1] > piece[0]),
			),
		[...from],
	);

export const intersectRanges = (a: readonly TimeRange[], b: readonly TimeRange[]): TimeRange[] =>
	mergeRanges(a.flatMap((range) => clipRanges(b, range)));

/** The lane's working hours inside `range`, merged. */
export const workingHours = (lane: OverlapLane, range: TimeRange): TimeRange[] =>
	mergeRanges(clipRanges(lane.available, range));

/** Working hours minus busy time, inside `range`. */
export const freeWindows = (lane: OverlapLane, range: TimeRange): TimeRange[] =>
	subtractRanges(
		workingHours(lane, range),
		mergeRanges((lane.busy ?? []).map((busy) => asRange(busy.start, busy.end))),
	);

/** The intersection of every required lane's free windows; optional lanes never constrain it. */
export const sharedWindows = (lanes: readonly OverlapLane[], range: TimeRange): TimeRange[] => {
	const required = lanes.filter((lane) => lane.optional !== true).map((lane) => freeWindows(lane, range));
	return required.length === 0 ? [] : required.reduce((shared, windows) => intersectRanges(shared, windows));
};

/** The earliest `duration`-long slot, starting where the first big-enough window starts. */
export const firstFit = (windows: readonly TimeRange[], duration: number): TimeRange | null => {
	if (duration <= 0) return null;
	const fit = windows.find((window) => window[1] - window[0] >= duration);
	return fit === undefined ? null : asRange(fit[0], fit[0] + duration);
};

export const totalDuration = (windows: readonly TimeRange[]): number =>
	windows.reduce((sum, window) => sum + (window[1] - window[0]), 0);

const covers = (ranges: readonly TimeRange[], slot: TimeRange): boolean =>
	ranges.some((range) => range[0] <= slot[0] && range[1] >= slot[1]);

const touches = (ranges: readonly TimeRange[], slot: TimeRange): boolean =>
	ranges.some((range) => range[0] < slot[1] && range[1] > slot[0]);

/**
 * How `lane` reads at `slot`: its own clock time, the day shift against the axis clock, and
 * whether it is free, busy (inside working hours but occupied) or off (outside working hours).
 */
export function laneAt(lane: OverlapLane, slot: TimeRange, axis_offset = 0): LaneReading {
	const working = mergeRanges(lane.available);
	const busy = (lane.busy ?? []).map((item) => asRange(item.start, item.end));
	const state: LaneState = !covers(working, slot) ? "off" : touches(busy, slot) ? "busy" : "free";
	return {
		local: formatClock(slot[0], lane.offsetMinutes),
		shift: dayShift(slot[0] + (lane.offsetMinutes - axis_offset) * MS_PER_MINUTE, slot[0], axis_offset),
		state,
	};
}

/** "2h", "1h 30m", "45m": the shared-time badge. */
export function formatHours(ms: number): string {
	const minutes = Math.max(0, Math.round(ms / MS_PER_MINUTE));
	const hours = Math.floor(minutes / 60);
	const rest = minutes % 60;
	if (hours === 0) return `${String(rest)}m`;
	return rest === 0 ? `${String(hours)}h` : `${String(hours)}h ${String(rest)}m`;
}

/** Replaces every `{name}` in `template`. */
export const fillTemplate = (template: string, values: Readonly<Record<string, string>>): string =>
	Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, value), template);

/** "a", "a and b", "a, b and c". */
export const joinList = (items: readonly string[]): string =>
	items.length <= 1 ? (items.at(0) ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1) ?? ""}`;
