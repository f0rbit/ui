import { describe, expect, test } from "bun:test";
import { heatmapWeeks, isOutsideRange, levelOf, quantileThresholds } from "./heatmap-model";

describe("heatmapWeeks", () => {
	test("week_starts_on 1 (Monday) pads both ends", () => {
		// 2026-12-01 is a Tuesday and 2026-12-05 a Saturday: one Monday-first column, Nov 30 – Dec 6.
		const weeks = heatmapWeeks("2026-12-01", "2026-12-05", 1);
		expect(weeks.length).toBe(1);
		expect(weeks.at(0)?.at(0)).toBe("2026-11-30");
		expect(weeks.at(0)?.at(6)).toBe("2026-12-06");
	});

	test("week_starts_on 0 (Sunday) shifts the padding", () => {
		const weeks = heatmapWeeks("2026-12-01", "2026-12-01", 0);
		expect(weeks.length).toBe(1);
		expect(weeks.at(0)?.at(0)).toBe("2026-11-29");
		expect(weeks.at(0)?.at(6)).toBe("2026-12-05");
	});

	test("a range already on week boundaries yields whole columns", () => {
		// Mon 2026-11-30 through Sun 2026-12-20 = 3 whole weeks.
		const weeks = heatmapWeeks("2026-11-30", "2026-12-20", 1);
		expect(weeks.length).toBe(3);
		for (const week of weeks) expect(week.length).toBe(7);
		expect(weeks.at(-1)?.at(6)).toBe("2026-12-20");
	});

	test("a leap year keeps 29 February in the grid", () => {
		// February 2028: the 1st is a Tuesday; Monday-first columns span Jan 31 – Mar 5.
		const weeks = heatmapWeeks("2028-02-01", "2028-02-29", 1);
		expect(weeks.length).toBe(5);
		expect(weeks.at(0)?.at(0)).toBe("2028-01-31");
		expect(weeks.at(-1)?.at(6)).toBe("2028-03-05");
		const days = weeks.flat();
		expect(days.includes("2028-02-29")).toBe(true);
	});

	test("a DST boundary cannot shift a cell: columns are UTC day strings", () => {
		// US DST 2026 starts 2026-03-08 (a Sunday). The grid is pure UTC arithmetic, so the
		// Sunday-first columns land on the calendar dates regardless of the host timezone.
		const weeks = heatmapWeeks("2026-03-07", "2026-03-09", 0);
		expect(weeks.length).toBe(2);
		expect(weeks.at(0)?.at(0)).toBe("2026-03-01");
		expect(weeks.at(1)?.at(0)).toBe("2026-03-08");
		expect(weeks.at(1)?.at(6)).toBe("2026-03-14");
	});

	test("an inverted range yields no columns", () => {
		expect(heatmapWeeks("2026-12-10", "2026-12-01", 1)).toEqual([]);
	});
});

describe("quantileThresholds", () => {
	test("quantiles of the non-zero values, 4 levels by default", () => {
		const values: Record<string, number> = {};
		for (let n = 1; n <= 8; n++) values[`2026-01-${String(n).padStart(2, "0")}`] = n;
		expect(quantileThresholds(values)).toEqual([3, 5, 7]);
	});

	test("zeros and missing dates are excluded", () => {
		const values: Record<string, number> = { "2026-01-01": 0, "2026-01-02": 10, "2026-01-03": 20, "2026-01-04": 30 };
		expect(quantileThresholds(values)).toEqual([10, 20, 30]);
	});

	test("empty or all-zero input yields no thresholds", () => {
		expect(quantileThresholds({})).toEqual([]);
		expect(quantileThresholds({ "2026-01-01": 0 })).toEqual([]);
	});

	test("an explicit level count scales the split", () => {
		const values: Record<string, number> = { a: 1, b: 2, c: 3, d: 4 };
		expect(quantileThresholds(values, 2)).toEqual([3]);
		expect(quantileThresholds(values, 5).length).toBe(4);
	});
});

describe("levelOf", () => {
	const thresholds = [3, 7, 13];

	test("zero, negative and non-finite values are level 0", () => {
		expect(levelOf(0, thresholds)).toBe(0);
		expect(levelOf(-2, thresholds)).toBe(0);
		expect(levelOf(Number.NaN, thresholds)).toBe(0);
	});

	test("a value equal to a threshold moves up", () => {
		expect(levelOf(1, thresholds)).toBe(1);
		expect(levelOf(3, thresholds)).toBe(2);
		expect(levelOf(7, thresholds)).toBe(3);
		expect(levelOf(13, thresholds)).toBe(4);
	});

	test("values above every threshold cap at the top level", () => {
		expect(levelOf(26, thresholds)).toBe(4);
	});

	test("no thresholds makes every positive value level 1", () => {
		expect(levelOf(5, [])).toBe(1);
	});
});

describe("isOutsideRange", () => {
	test("flags the padded week cells only", () => {
		expect(isOutsideRange("2026-11-30", "2026-12-01", "2026-12-05")).toBe(true);
		expect(isOutsideRange("2026-12-05", "2026-12-01", "2026-12-05")).toBe(false);
		expect(isOutsideRange("2026-12-06", "2026-12-01", "2026-12-05")).toBe(true);
	});
});
