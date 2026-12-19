import { describe, expect, test } from "bun:test";
import {
	axisPercent,
	clockTicks,
	dayShift,
	durationTicks,
	formatClock,
	formatDuration,
	spanPercent,
	zoneOffsetMinutes,
	type TimeRange,
} from "./time-axis";

// OverlapFinder's Halden fixture: Tue 12 Jan 2027, visible window 06:00–24:00 UTC.
const HALDEN_RANGE: TimeRange = [Date.UTC(2027, 0, 12, 6), Date.UTC(2027, 0, 13, 0)];
const HOUR = 3_600_000;

describe("axisPercent", () => {
	test("maps the middle of the range", () => {
		expect(axisPercent(Date.UTC(2027, 0, 12, 12), HALDEN_RANGE)).toBeCloseTo(33.333, 2);
	});

	test("clamps below and above the range", () => {
		expect(axisPercent(HALDEN_RANGE[0] - 1, HALDEN_RANGE)).toBe(0);
		expect(axisPercent(HALDEN_RANGE[1] + 1, HALDEN_RANGE)).toBe(100);
	});

	test("a flat range never divides by zero", () => {
		expect(axisPercent(500, [500, 500])).toBe(0);
		expect(axisPercent(501, [500, 500])).toBe(100);
	});
});

describe("spanPercent", () => {
	const range: TimeRange = [0, 1000];

	test("a span inside the range passes through", () => {
		expect(spanPercent([200, 500], range)).toEqual({ start: 20, size: 30 });
	});

	test("clips a span at the range start", () => {
		expect(spanPercent([-500, 500], range)).toEqual({ start: 0, size: 50 });
	});

	test("clips a span at the range end", () => {
		expect(spanPercent([600, 1500], range)).toEqual({ start: 60, size: 40 });
	});

	test("a span covering the range clips to the full range", () => {
		expect(spanPercent([-100, 2000], range)).toEqual({ start: 0, size: 100 });
	});

	test("returns null for a span fully before, fully after, or touching a boundary", () => {
		expect(spanPercent([-300, -100], range)).toBeNull();
		expect(spanPercent([1200, 1400], range)).toBeNull();
		expect(spanPercent([-100, 0], range)).toBeNull();
		expect(spanPercent([1000, 1100], range)).toBeNull();
	});
});

describe("formatDuration", () => {
	test("milliseconds below one second", () => {
		expect(formatDuration(0)).toBe("0 ms");
		expect(formatDuration(182)).toBe("182 ms");
		expect(formatDuration(999)).toBe("999 ms");
	});

	test("seconds with two decimals", () => {
		expect(formatDuration(1000)).toBe("1 s");
		expect(formatDuration(1240)).toBe("1.24 s");
		expect(formatDuration(12_500)).toBe("12.5 s");
	});

	test("the 59.999 s boundary rounds up to a minute", () => {
		expect(formatDuration(59_999)).toBe("1 m");
	});

	test("minutes and seconds", () => {
		expect(formatDuration(60_000)).toBe("1 m");
		expect(formatDuration(61_000)).toBe("1 m 1 s");
		expect(formatDuration(125_000)).toBe("2 m 5 s");
	});

	test("hours drop the seconds", () => {
		expect(formatDuration(3_600_000)).toBe("1 h");
		expect(formatDuration(5_400_000)).toBe("1 h 30 m");
		expect(formatDuration(7_385_000)).toBe("2 h 3 m");
	});

	test("a negative duration clamps to 0 ms", () => {
		expect(formatDuration(-40)).toBe("0 ms");
	});
});

describe("durationTicks", () => {
	test("uses niceTicks and labels with formatDuration", () => {
		const ticks = durationTicks([0, 1450], 3);
		expect(ticks.map((tick) => tick.label)).toEqual(["0 ms", "750 ms", "1.5 s"]);
		expect(ticks.map((tick) => tick.at)).toEqual([0, 750, 1500]);
		expect(ticks.at(0)?.percent).toBe(0);
		expect(ticks.at(1)?.percent).toBeCloseTo(51.72, 1);
		expect(ticks.at(-1)?.percent).toBe(100);
	});

	test("the first tick is 0 ms when the range starts at 0", () => {
		const ticks = durationTicks([0, 1450], 3);
		expect(ticks.at(0)?.label).toBe("0 ms");
	});

	test("out-of-range ticks clamp to the edges", () => {
		const ticks = durationTicks([200, 1200], 3);
		expect(ticks.map((tick) => tick.at)).toEqual([0, 750, 1500]);
		expect(ticks.map((tick) => tick.percent)).toEqual([0, 55, 100]);
	});

	test("edges land on the first and last tick", () => {
		const ticks = durationTicks([0, 1450], 3);
		expect(ticks.map((tick) => tick.edge)).toEqual(["start", null, "end"]);
	});

	test("a default count of 5 fills the axis", () => {
		const ticks = durationTicks([0, 60_000]);
		expect(ticks.map((tick) => tick.label)).toEqual(["0 ms", "15 s", "30 s", "45 s", "1 m"]);
	});

	test("is deterministic across calls", () => {
		expect(durationTicks([0, 1450], 3)).toEqual(durationTicks([0, 1450], 3));
	});
});

describe("clockTicks", () => {
	test("the Halden fixture: 06–24 UTC every 3 h, labelled 06·…·24", () => {
		const ticks = clockTicks(HALDEN_RANGE, 180);
		expect(ticks.map((tick) => tick.label)).toEqual(["06", "09", "12", "15", "18", "21", "24"]);
		expect(ticks.map((tick) => tick.at)).toEqual([
			Date.UTC(2027, 0, 12, 6),
			Date.UTC(2027, 0, 12, 9),
			Date.UTC(2027, 0, 12, 12),
			Date.UTC(2027, 0, 12, 15),
			Date.UTC(2027, 0, 12, 18),
			Date.UTC(2027, 0, 12, 21),
			Date.UTC(2027, 0, 13, 0),
		]);
		expect(ticks.at(0)?.percent).toBe(0);
		expect(ticks.at(-1)?.percent).toBe(100);
	});

	test("edges land on the first and last tick", () => {
		const ticks = clockTicks(HALDEN_RANGE, 180);
		expect(ticks.map((tick) => tick.edge)).toEqual(["start", null, null, null, null, null, "end"]);
	});

	test("a +630 (10:30) offset aligns ticks to local hours", () => {
		const ticks = clockTicks(HALDEN_RANGE, 180, 630);
		expect(ticks.map((tick) => tick.label)).toEqual(["18", "21", "00", "03", "06", "09"]);
		expect(ticks.map((tick) => tick.at)).toEqual([
			Date.UTC(2027, 0, 12, 7, 30),
			Date.UTC(2027, 0, 12, 10, 30),
			Date.UTC(2027, 0, 12, 13, 30),
			Date.UTC(2027, 0, 12, 16, 30),
			Date.UTC(2027, 0, 12, 19, 30),
			Date.UTC(2027, 0, 12, 22, 30),
		]);
	});

	test("a +330 (5:30) offset aligns ticks to local hours", () => {
		const ticks = clockTicks(HALDEN_RANGE, 180, 330);
		expect(ticks.map((tick) => tick.label)).toEqual(["12", "15", "18", "21", "00", "03"]);
		expect(ticks.map((tick) => tick.at)).toEqual([
			Date.UTC(2027, 0, 12, 6, 30),
			Date.UTC(2027, 0, 12, 9, 30),
			Date.UTC(2027, 0, 12, 12, 30),
			Date.UTC(2027, 0, 12, 15, 30),
			Date.UTC(2027, 0, 12, 18, 30),
			Date.UTC(2027, 0, 12, 21, 30),
		]);
	});

	test("a negative offset keeps UTC mid-range 00 ticks labelled 00, not 24", () => {
		const ticks = clockTicks(HALDEN_RANGE, 180, -300);
		expect(ticks.map((tick) => tick.label)).toEqual(["03", "06", "09", "12", "15", "18"]);
		expect(ticks.map((tick) => tick.at)).toEqual([
			Date.UTC(2027, 0, 12, 8),
			Date.UTC(2027, 0, 12, 11),
			Date.UTC(2027, 0, 12, 14),
			Date.UTC(2027, 0, 12, 17),
			Date.UTC(2027, 0, 12, 20),
			Date.UTC(2027, 0, 12, 23),
		]);
	});

	test("a tick on the range end at local 00:00 is labelled 24, whatever the offset", () => {
		const ticks = clockTicks([Date.UTC(2027, 0, 12, 21), Date.UTC(2027, 0, 12, 23)], 60, 60);
		expect(ticks.map((tick) => tick.label)).toEqual(["22", "23", "24"]);
		expect(ticks.at(-1)?.at).toBe(Date.UTC(2027, 0, 12, 23));
	});

	test("a mid-range local 00:00 keeps the 00 label", () => {
		const ticks = clockTicks(HALDEN_RANGE, 180, 630);
		expect(ticks.map((tick) => tick.label)).toContain("00");
		expect(ticks.map((tick) => tick.label)).not.toContain("24");
	});

	test("a range with no aligned instant yields no ticks", () => {
		expect(clockTicks([Date.UTC(2027, 0, 12, 6, 10), Date.UTC(2027, 0, 12, 6, 50)], 60)).toEqual([]);
		expect(clockTicks([Date.UTC(2027, 0, 12, 6, 10), Date.UTC(2027, 0, 12, 8, 50)], 180)).toEqual([]);
	});

	test("a single aligned tick gets the start edge", () => {
		const ticks = clockTicks([Date.UTC(2027, 0, 12, 6), Date.UTC(2027, 0, 12, 6, 59)], 60);
		expect(ticks).toHaveLength(1);
		expect(ticks.at(0)).toEqual({ at: Date.UTC(2027, 0, 12, 6), percent: 0, label: "06", edge: "start" });
	});

	test("is deterministic across calls", () => {
		expect(clockTicks(HALDEN_RANGE, 180, 630)).toEqual(clockTicks(HALDEN_RANGE, 180, 630));
	});
});

describe("formatClock", () => {
	test("formats an instant in UTC", () => {
		expect(formatClock(Date.UTC(2027, 0, 12))).toBe("00:00");
		expect(formatClock(Date.UTC(2027, 0, 12, 14, 30))).toBe("14:30");
	});

	test("shifts by the offset", () => {
		expect(formatClock(Date.UTC(2027, 0, 12, 9), 330)).toBe("14:30");
		expect(formatClock(Date.UTC(2027, 0, 12, 17), -210)).toBe("13:30");
	});

	test("wraps across midnight for both signs", () => {
		expect(formatClock(Date.UTC(2027, 0, 12, 23, 45), 60)).toBe("00:45");
		expect(formatClock(Date.UTC(2027, 0, 13, 0, 15), -60)).toBe("23:15");
	});
});

describe("dayShift", () => {
	const day = Date.UTC(2027, 0, 12);

	test("same local day is 0", () => {
		expect(dayShift(day + HOUR, day, 0)).toBe(0);
		expect(dayShift(day + 2 * HOUR, day + HOUR, 0)).toBe(0);
	});

	test("a later offset pushes a late instant into the next local day", () => {
		expect(dayShift(Date.UTC(2027, 0, 12, 23), day + HOUR, 120)).toBe(1);
	});

	test("an earlier offset pulls an early instant behind the reference's local day", () => {
		expect(dayShift(day + HOUR, Date.UTC(2027, 0, 12, 23), 120)).toBe(-1);
	});

	test("a negative offset shifts the boundary the other way", () => {
		expect(dayShift(Date.UTC(2027, 0, 13, 1), Date.UTC(2027, 0, 12, 23), -60)).toBe(1);
		expect(dayShift(Date.UTC(2027, 0, 13), Date.UTC(2027, 0, 12, 23), -60)).toBe(0);
	});
});

describe("zoneOffsetMinutes", () => {
	test("London is GMT in January and BST in June", () => {
		expect(zoneOffsetMinutes(Date.UTC(2027, 0, 12), "Europe/London")).toBe(0);
		expect(zoneOffsetMinutes(Date.UTC(2027, 5, 15), "Europe/London")).toBe(60);
	});

	test("Adelaide is +10:30 (630) during southern-summer DST and +9:30 (570) in winter", () => {
		expect(zoneOffsetMinutes(Date.UTC(2027, 0, 12), "Australia/Adelaide")).toBe(630);
		expect(zoneOffsetMinutes(Date.UTC(2027, 6, 12), "Australia/Adelaide")).toBe(570);
	});

	test("a half-hour zone without DST is stable year-round", () => {
		expect(zoneOffsetMinutes(Date.UTC(2027, 0, 12), "Asia/Kolkata")).toBe(330);
		expect(zoneOffsetMinutes(Date.UTC(2027, 6, 12), "Asia/Kolkata")).toBe(330);
	});

	test("negative western offsets and UTC", () => {
		expect(zoneOffsetMinutes(Date.UTC(2027, 0, 12), "America/New_York")).toBe(-300);
		expect(zoneOffsetMinutes(Date.UTC(2027, 6, 12), "America/New_York")).toBe(-240);
		expect(zoneOffsetMinutes(Date.UTC(2027, 0, 12), "UTC")).toBe(0);
	});
});
