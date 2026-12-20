/**
 * The Halden fixture (Tue 12 Jan 2027) behind the OverlapFinder demo, as plain data with no
 * imports: the docs page, the SSR/hydration cases and `test/overlap-demo.test.ts` all read the
 * same numbers, so a demo that drifts from what it claims fails a unit test, not a screenshot.
 * Offsets are resolved numbers (London in January is UTC+0), never zone names.
 */

type Range = readonly [start: number, end: number];

type Lane = {
  id: string;
  name: string;
  place: string;
  offsetMinutes: number;
  available: readonly Range[];
  busy?: readonly { start: number; end: number; label?: string }[];
  optional?: boolean;
};

const DAY_START = Date.UTC(2027, 0, 12);
const HOUR = 3_600_000;

/** `hour` UTC on Tue 12 Jan 2027; fractional and past-24 hours reach into neighbouring days. */
export const haldenAt = (hour: number): number => DAY_START + hour * HOUR;

const span = (from: number, to: number): Range => [haldenAt(from), haldenAt(to)];

/** The visible window: 06:00–24:00 UTC. */
export const haldenRange: Range = span(6, 24);

export const haldenDuration = 45 * 60_000;

/** Candidates the demo's "Other slots" button cycles through; both sit inside a shared window. */
export const haldenSlots: readonly Range[] = [span(14.5, 15.25), span(15.25, 16)];

export const haldenLanes: readonly Lane[] = [
  {
    id: "priya",
    name: "Priya Raman",
    place: "London",
    offsetMinutes: 0,
    available: [span(8, 18)],
    busy: [{ start: haldenAt(14), end: haldenAt(14.5), label: "1:1 with Grace" }],
  },
  {
    id: "jonas",
    name: "Jonas Weber",
    place: "Berlin",
    offsetMinutes: 60,
    available: [span(7, 16)],
    busy: [{ start: haldenAt(12), end: haldenAt(13), label: "Lunch" }],
  },
  {
    id: "mateo",
    name: "Mateo Silva",
    place: "New York",
    offsetMinutes: -300,
    available: [span(13.5, 22.5)],
    busy: [{ start: haldenAt(16), end: haldenAt(17), label: "Customer call" }],
  },
  {
    id: "noah",
    name: "Noah Kim",
    place: "Adelaide",
    offsetMinutes: 630,
    // 08:00–17:00 Adelaide on Tuesday and on Wednesday: the first starts before the window, the
    // second crosses its end, and both are clipped to it, never wrapped.
    available: [span(-2.5, 6.5), span(21.5, 30.5)],
    optional: true,
  },
];

/** Two required people whose working hours never meet: Priya 08–12 UTC, Mateo 13:30–22:30 UTC. */
export const quietLanes: readonly Lane[] = [
  { ...haldenLanes[0], available: [span(8, 12)], busy: [] },
  haldenLanes[2],
  haldenLanes[3],
];
