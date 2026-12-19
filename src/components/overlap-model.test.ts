import { describe, expect, test } from "bun:test";
import {
	fillTemplate,
	firstFit,
	formatHours,
	freeWindows,
	intersectRanges,
	joinList,
	laneAt,
	mergeRanges,
	sharedWindows,
	subtractRanges,
	totalDuration,
	workingHours,
	type OverlapLane,
} from "./overlap-model";
import type { TimeRange } from "./time-axis";

const HOUR = 3_600_000;
const at = (hour: number): number => Date.UTC(2027, 0, 12) + hour * HOUR;
const span = (from: number, to: number): TimeRange => [at(from), at(to)];
const RANGE = span(6, 24);

const lane = (overrides: Partial<OverlapLane> & Pick<OverlapLane, "id" | "available">): OverlapLane => ({
	name: overrides.id,
	offsetMinutes: 0,
	...overrides,
});

describe("range arithmetic", () => {
	test("mergeRanges sorts, merges touching ranges and drops empty ones", () => {
		expect(mergeRanges([span(10, 12), span(8, 10), span(5, 5), span(11, 13)])).toEqual([span(8, 13)]);
	});

	test("subtractRanges splits a range around a hole and ignores holes that miss it", () => {
		expect(subtractRanges([span(8, 18)], [span(12, 13), span(20, 22)])).toEqual([span(8, 12), span(13, 18)]);
	});

	test("intersectRanges keeps only the overlap of both sets", () => {
		expect(intersectRanges([span(8, 12), span(14, 18)], [span(10, 16)])).toEqual([span(10, 12), span(14, 16)]);
	});
});

describe("freeWindows and sharedWindows", () => {
	const priya = lane({ id: "priya", available: [span(8, 18)], busy: [{ start: at(14), end: at(14.5) }] });
	const jonas = lane({ id: "jonas", available: [span(7, 16)], busy: [{ start: at(12), end: at(13) }] });
	const mateo = lane({ id: "mateo", available: [span(13.5, 22.5)], busy: [{ start: at(16), end: at(17) }] });
	const noah = lane({ id: "noah", available: [span(21.5, 30.5)], optional: true });

	test("a lane's free time is its working hours minus busy time", () => {
		expect(freeWindows(priya, RANGE)).toEqual([span(8, 14), span(14.5, 18)]);
	});

	test("the shared windows are the required lanes' intersection, and the optional lane never narrows it", () => {
		const shared = sharedWindows([priya, jonas, mateo, noah], RANGE);
		expect(shared).toEqual([span(13.5, 14), span(14.5, 16)]);
		expect(sharedWindows([priya, jonas, mateo], RANGE)).toEqual(shared);
		expect(totalDuration(shared)).toBe(2 * HOUR);
	});

	test("an overnight interval crossing the range end is clipped, not wrapped", () => {
		expect(workingHours(noah, RANGE)).toEqual([span(21.5, 24)]);
	});

	test("an interval wholly outside the range contributes nothing", () => {
		expect(workingHours(lane({ id: "far", available: [span(30, 36)] }), RANGE)).toEqual([]);
	});

	test("no required lane gives no shared time", () => {
		expect(sharedWindows([noah], RANGE)).toEqual([]);
		expect(sharedWindows([], RANGE)).toEqual([]);
	});

	test("working hours that never meet give no shared time and no fit", () => {
		const morning = lane({ id: "am", available: [span(8, 12)] });
		const evening = lane({ id: "pm", available: [span(14, 20)] });
		const shared = sharedWindows([morning, evening], RANGE);
		expect(shared).toEqual([]);
		expect(firstFit(shared, 45 * 60_000)).toBeNull();
	});

	test("firstFit starts at the first window long enough, and rejects a non-positive duration", () => {
		const windows = [span(13.5, 14), span(14.5, 16)];
		expect(firstFit(windows, 45 * 60_000)).toEqual(span(14.5, 15.25));
		expect(firstFit(windows, 30 * 60_000)).toEqual(span(13.5, 14));
		expect(firstFit(windows, 2 * HOUR)).toBeNull();
		expect(firstFit(windows, 0)).toBeNull();
	});
});

describe("laneAt", () => {
	const priya = lane({ id: "priya", available: [span(8, 18)], busy: [{ start: at(14), end: at(14.5) }] });
	const noah = lane({ id: "noah", available: [span(21.5, 30.5)], offsetMinutes: 630 });
	const mateo = lane({ id: "mateo", available: [span(13.5, 22.5)], offsetMinutes: -300 });

	test("a slot inside working hours and clear of busy time is free", () => {
		expect(laneAt(priya, span(14.5, 15.25))).toEqual({ local: "14:30", shift: 0, state: "free" });
	});

	test("a slot inside working hours that meets busy time is busy", () => {
		expect(laneAt(priya, span(13.75, 14.25)).state).toBe("busy");
	});

	test("a slot outside working hours is off, and the local clock rolls into the next day", () => {
		expect(laneAt(noah, span(14.5, 15.25))).toEqual({ local: "01:00", shift: 1, state: "off" });
	});

	test("the day shift can go backwards", () => {
		expect(laneAt(mateo, span(2, 3))).toEqual({ local: "21:00", shift: -1, state: "off" });
	});

	test("the shift is measured against the axis clock, not UTC", () => {
		expect(laneAt(priya, span(3, 3.25), -300).shift).toBe(1);
		expect(laneAt(priya, span(3, 3.25)).shift).toBe(0);
	});
});

describe("formatting helpers", () => {
	test("formatHours", () => {
		expect([0, 45 * 60_000, 2 * HOUR, 90 * 60_000].map(formatHours)).toEqual(["0m", "45m", "2h", "1h 30m"]);
	});

	test("fillTemplate replaces every placeholder", () => {
		expect(fillTemplate("{d} shared, {d}!", { d: "2h" })).toBe("2h shared, 2h!");
	});

	test("joinList", () => {
		expect([[], ["a"], ["a", "b"], ["a", "b", "c"]].map(joinList)).toEqual(["", "a", "a and b", "a, b and c"]);
	});
});
