import { describe, expect, test } from "bun:test";
import {
	addDays,
	addMonths,
	compareIso,
	daysInMonth,
	formatIsoDate,
	monthWeeks,
	parseIsoDate,
	todayIso,
	weekdayOf,
} from "./calendar-date";

describe("parseIsoDate", () => {
	test("parses a valid date", () => {
		expect(parseIsoDate("2026-12-18")).toEqual({ year: 2026, month: 12, day: 18 });
	});

	test("rejects malformed and out-of-range values", () => {
		for (const bad of ["2026-13-01", "2026-00-10", "2026-02-30", "2026-12-32", "2026-12", "20261218", "garbage", ""]) {
			expect(parseIsoDate(bad)).toBeNull();
		}
	});

	test("leap years follow the Gregorian rule", () => {
		expect(parseIsoDate("2024-02-29")).toEqual({ year: 2024, month: 2, day: 29 });
		expect(parseIsoDate("2000-02-29")).toEqual({ year: 2000, month: 2, day: 29 });
		expect(parseIsoDate("2026-02-29")).toBeNull();
		expect(parseIsoDate("1900-02-29")).toBeNull();
	});
});

describe("formatIsoDate", () => {
	test("pads month and day", () => {
		expect(formatIsoDate({ year: 2026, month: 1, day: 5 })).toBe("2026-01-05");
	});
});

describe("addDays", () => {
	test("rolls over months and years", () => {
		expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
		expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
		expect(addDays("2026-12-18", -1)).toBe("2026-12-17");
	});

	test("a DST boundary is exactly one calendar day later (arithmetic runs in UTC)", () => {
		expect(addDays("2026-03-07", 1)).toBe("2026-03-08");
		expect(addDays("2026-11-01", 1)).toBe("2026-11-02");
	});
});

describe("addMonths", () => {
	test("clamps the day to the target month's length", () => {
		expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
		expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
		expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
	});

	test("preserves the day when it exists in the target month", () => {
		expect(addMonths("2026-12-18", 1)).toBe("2027-01-18");
		expect(addMonths("2026-02-28", 12)).toBe("2027-02-28");
		expect(addMonths("2024-02-29", 12)).toBe("2025-02-28");
		expect(addMonths("2026-12-18", -13)).toBe("2025-11-18");
	});
});

describe("compareIso", () => {
	test("orders lexicographically", () => {
		expect(compareIso("2026-12-17", "2026-12-18")).toBe(-1);
		expect(compareIso("2026-12-18", "2026-12-18")).toBe(0);
		expect(compareIso("2027-01-01", "2026-12-31")).toBe(1);
	});
});

describe("todayIso", () => {
	test("formats the local date of the given instant", () => {
		expect(todayIso(new Date(2026, 11, 14, 23, 59, 59))).toBe("2026-12-14");
		expect(todayIso(new Date(2026, 0, 1))).toBe("2026-01-01");
	});
});

describe("daysInMonth", () => {
	test("1-based months", () => {
		expect(daysInMonth(2026, 2)).toBe(28);
		expect(daysInMonth(2024, 2)).toBe(29);
		expect(daysInMonth(2026, 12)).toBe(31);
	});
});

describe("weekdayOf", () => {
	test("0 is Sunday, 6 is Saturday", () => {
		expect(weekdayOf("2026-12-13")).toBe(0);
		expect(weekdayOf("2026-12-14")).toBe(1);
		expect(weekdayOf("2026-12-19")).toBe(6);
	});
});

describe("monthWeeks", () => {
	test("Feb 2027 (weekStartsOn 1): 4 rows — the month starts on a Monday and has 28 days", () => {
		const weeks = monthWeeks(2027, 2, 1);
		expect(weeks.length).toBe(4);
		expect(weeks.at(0)?.at(0)).toBe("2027-02-01");
		expect(weeks.at(-1)?.at(-1)).toBe("2027-02-28");
	});

	test("Dec 2026 (weekStartsOn 1): 5 rows", () => {
		const weeks = monthWeeks(2026, 12, 1);
		expect(weeks.length).toBe(5);
		expect(weeks.at(0)?.at(0)).toBe("2026-11-30");
		expect(weeks.at(-1)?.at(-1)).toBe("2027-01-03");
	});

	test("Aug 2026 (weekStartsOn 1): 6 rows — the month starts on a Saturday and has 31 days", () => {
		const weeks = monthWeeks(2026, 8, 1);
		expect(weeks.length).toBe(6);
		expect(weeks.at(0)?.at(0)).toBe("2026-07-27");
		expect(weeks.at(-1)?.at(-1)).toBe("2026-09-06");
	});

	test("Feb 2026 (weekStartsOn 0): 4 rows — the month starts on a Sunday", () => {
		const weeks = monthWeeks(2026, 2, 0);
		expect(weeks.length).toBe(4);
		expect(weeks.at(0)?.at(0)).toBe("2026-02-01");
	});

	test("every row is a full week of valid dates starting on the week's first day", () => {
		const weeks = monthWeeks(2026, 8, 1);
		expect(weeks.every((week) => week.length === 7)).toBe(true);
		for (const week of weeks) {
			for (const iso of week) {
				expect(parseIsoDate(iso)).not.toBeNull();
			}
			expect(weekdayOf(week.at(0) ?? "")).toBe(1);
		}
	});
});
