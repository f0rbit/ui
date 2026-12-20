/**
 * The OverlapFinder demo fixture (docs/src/components/demos/overlap-fixture.ts) shows what the
 * docs page and the docs-shots checks claim it shows. A fixture that drifts fails here, as a unit
 * test, instead of as a screenshot mismatch.
 */
import { describe, expect, test } from "bun:test";
import {
	haldenAt,
	haldenDuration,
	haldenLanes,
	haldenRange,
	haldenSlots,
	quietLanes,
} from "../docs/src/components/demos/overlap-fixture";
import { firstFit, laneAt, sharedWindows, totalDuration, workingHours } from "../src/components/overlap-model";
import { clockTicks, formatClock, spanPercent } from "../src/components/time-axis";

const clock = (range: readonly [number, number]): string => `${formatClock(range[0])}–${formatClock(range[1])}`;

describe("the Halden demo fixture", () => {
	const shared = sharedWindows(haldenLanes, haldenRange);

	test("shares 13:30–14:00 and 14:30–16:00 UTC, which is 2h, with the first fit at 14:30–15:15", () => {
		expect(shared.map(clock)).toEqual(["13:30–14:00", "14:30–16:00"]);
		expect(totalDuration(shared)).toBe(2 * 3_600_000);
		const fit = firstFit(shared, haldenDuration);
		expect(fit === null ? "none" : clock(fit)).toBe("14:30–15:15");
	});

	test("the shots' pinned band geometry is the shared windows' share of 06:00–24:00", () => {
		expect(shared.map((window) => spanPercent(window, haldenRange))).toEqual([
			{ start: 41.6667, size: 2.7778 },
			{ start: 47.2222, size: 8.3333 },
		]);
	});

	test("the axis ticks are 06 09 12 15 18 21 24, and the 390px check's visible labels are 06 09 21 24", () => {
		const ticks = clockTicks(haldenRange, 180, 0);
		expect(ticks.map((tick) => tick.label)).toEqual(["06", "09", "12", "15", "18", "21", "24"]);
		const mid = (haldenAt(14.5) + haldenAt(15.25)) / 2;
		const midPercent = ((mid - haldenRange[0]) / (haldenRange[1] - haldenRange[0])) * 100;
		const hourPercent = 100 / 18;
		const visible = ticks.filter((tick) => Math.abs(tick.percent - midPercent) >= 3.5 * hourPercent);
		expect(visible.map((tick) => tick.label)).toEqual(["06", "09", "21", "24"]);
	});

	test("Noah, the optional lane, is off-hours at the proposal and a day ahead; the others are free", () => {
		const proposal = haldenSlots[0];
		const readings = Object.fromEntries(haldenLanes.map((lane) => [lane.id, laneAt(lane, proposal)]));
		expect(readings.noah).toEqual({ local: "01:00", shift: 1, state: "off" });
		expect(["priya", "jonas", "mateo"].map((id) => readings[id].state)).toEqual(["free", "free", "free"]);
		expect(readings.mateo.local).toBe("09:30");
	});

	test("Noah's two shifts are both clipped to the window", () => {
		const noah = haldenLanes.find((lane) => lane.id === "noah");
		expect(noah === undefined ? [] : workingHours(noah, haldenRange).map(clock)).toEqual([
			"06:00–06:30",
			"21:30–00:00",
		]);
	});

	test("both 'Other slots' candidates sit inside a shared window", () => {
		expect(haldenSlots.every((slot) => shared.some((window) => window[0] <= slot[0] && window[1] >= slot[1]))).toBe(
			true,
		);
	});
});

describe("the no-shared-time demo fixture", () => {
	test("has required lanes that never meet, so there is no band and no fit", () => {
		const shared = sharedWindows(quietLanes, haldenRange);
		expect(shared).toEqual([]);
		expect(firstFit(shared, haldenDuration)).toBeNull();
		expect(quietLanes.filter((lane) => lane.optional !== true).length).toBe(2);
	});
});
