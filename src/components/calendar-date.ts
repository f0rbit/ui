/**
 * Pure ISO-date maths for Calendar and DatePicker: `YYYY-MM-DD` strings, no DOM and no ambient
 * clock reads (the caller passes `now`). Every computation decodes through UTC day numbers, so a
 * DST boundary in any timezone cannot shift a date. Months are 1-based (`2026-12-18` → 12).
 */

export type IsoDate = string;

export type ParsedIsoDate = { year: number; month: number; day: number };

const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

const pad2 = (value: number): string => String(value).padStart(2, "0");

export function formatIsoDate(parsed: ParsedIsoDate): IsoDate {
	return `${String(parsed.year)}-${pad2(parsed.month)}-${pad2(parsed.day)}`;
}

/** Structural + calendar validation: rejects `2026-13-01`, `2026-02-30`, `2026-12`, `garbage`. */
export function parseIsoDate(iso: IsoDate): ParsedIsoDate | null {
	const match = ISO_PATTERN.exec(iso);
	if (!match) return null;
	const year = Number(match.at(1));
	const month = Number(match.at(2));
	const day = Number(match.at(3));
	if (month < 1 || month > 12 || day < 1 || day > 31) return null;
	const decoded = new Date(Date.UTC(year, month - 1, day));
	if (decoded.getUTCMonth() !== month - 1 || decoded.getUTCDate() !== day) return null;
	return { year, month, day };
}

/** Exact UTC day number; NaN for an unparseable value (arithmetic on it stays NaN, never throws). */
const dayNumberOf = (iso: IsoDate): number => {
	const parsed = parseIsoDate(iso);
	return parsed ? Date.UTC(parsed.year, parsed.month - 1, parsed.day) / MS_PER_DAY : Number.NaN;
};

const isoOf = (days: number): IsoDate => new Date(days * MS_PER_DAY).toISOString().slice(0, 10);

export function addDays(iso: IsoDate, days: number): IsoDate {
	return isoOf(dayNumberOf(iso) + days);
}

/** Month arithmetic that clamps the day: 2026-01-31 + 1 month → 2026-02-28. */
export function addMonths(iso: IsoDate, months: number): IsoDate {
	const parsed = parseIsoDate(iso);
	if (!parsed) return iso;
	const targetMonth = parsed.month - 1 + months;
	const lastDay = new Date(Date.UTC(parsed.year, targetMonth + 1, 0)).getUTCDate();
	return isoOf(Date.UTC(parsed.year, targetMonth, Math.min(parsed.day, lastDay)) / MS_PER_DAY);
}

/** Zero-padded ISO strings order lexicographically, so a string compare is a date compare. */
export function compareIso(a: IsoDate, b: IsoDate): -1 | 0 | 1 {
	return a < b ? -1 : a > b ? 1 : 0;
}

/** The caller's local date from an explicit `now` — the only place a Date is decoded locally. */
export function todayIso(now: Date): IsoDate {
	return formatIsoDate({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
}

export function daysInMonth(year: number, month: number): number {
	return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** 0 = Sunday … 6 = Saturday, computed in UTC. -1 for an unparseable value. */
export function weekdayOf(iso: IsoDate): number {
	const parsed = parseIsoDate(iso);
	return parsed ? new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay() : -1;
}

/**
 * The weeks of one month: 7-day rows from the week containing day 1 through the week containing
 * the last day — 4 to 6 rows, never a fixed 6×7. Rows can start and end in neighbouring months;
 * those outside-month days are real dates and stay in the grid.
 */
export function monthWeeks(year: number, month: number, week_starts_on: number): readonly (readonly IsoDate[])[] {
	const firstDay = dayNumberOf(formatIsoDate({ year, month, day: 1 }));
	const offset = (weekdayOf(formatIsoDate({ year, month, day: 1 })) - week_starts_on + 7) % 7;
	const rowCount = Math.ceil((offset + daysInMonth(year, month)) / 7);
	return Array.from({ length: rowCount }, (_week, row) =>
		Array.from({ length: 7 }, (_cell, column) => isoOf(firstDay - offset + row * 7 + column)),
	);
}
