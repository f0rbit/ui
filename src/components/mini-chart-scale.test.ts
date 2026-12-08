import { describe, expect, test } from "bun:test";
import {
	areaPath,
	formatCompact,
	formatDay,
	formatNumber,
	linePath,
	linearScale,
	fittedTicks,
	nearestIndex,
	niceTicks,
} from "./mini-chart-scale";

describe("nearestIndex", () => {
	const xs = [0, 10, 20, 30];

	test("empty input has no nearest point", () => {
		expect(nearestIndex([], 5)).toBe(-1);
	});

	test("clamps before the first and after the last value", () => {
		expect(nearestIndex(xs, -100)).toBe(0);
		expect(nearestIndex(xs, 0)).toBe(0);
		expect(nearestIndex(xs, 30)).toBe(3);
		expect(nearestIndex(xs, 1000)).toBe(3);
	});

	test("picks the closer neighbour either side of a midpoint", () => {
		expect(nearestIndex(xs, 14)).toBe(1);
		expect(nearestIndex(xs, 16)).toBe(2);
		expect(nearestIndex(xs, 29)).toBe(3);
	});

	test("an exact midpoint resolves to the earlier point", () => {
		expect(nearestIndex(xs, 5)).toBe(0);
		expect(nearestIndex(xs, 15)).toBe(1);
		expect(nearestIndex(xs, 25)).toBe(2);
	});

	test("single value and uneven spacing", () => {
		expect(nearestIndex([42], -1)).toBe(0);
		expect(nearestIndex([0, 1, 100], 60)).toBe(2);
		expect(nearestIndex([0, 1, 100], 40)).toBe(1);
	});
});

describe("niceTicks", () => {
	test("0–1450 in three ticks is 0 / 750 / 1.5k", () => {
		const ticks = niceTicks(0, 1450, 3);
		expect(ticks).toEqual([0, 750, 1500]);
		expect(ticks.map(formatCompact)).toEqual(["0", "750", "1.5k"]);
	});

	test("never exceeds the requested count and always covers the domain", () => {
		for (const [min, max, count] of [
			[0, 8, 2],
			[1160, 1450, 2],
			[3, 97, 3],
			[-40, 40, 3],
			[0, 0.37, 3],
		] as const) {
			const ticks = niceTicks(min, max, count);
			expect(ticks.length).toBeLessThanOrEqual(count);
			expect(ticks.length).toBeGreaterThanOrEqual(2);
			expect(ticks[0]).toBeLessThanOrEqual(min);
			expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
		}
	});

	test("small error band and tight compact domains", () => {
		expect(niceTicks(0, 8, 2)).toEqual([0, 10]);
		expect(niceTicks(1160, 1450, 2)).toEqual([1000, 1500]);
	});

	test("a flat domain still yields a usable range", () => {
		expect(niceTicks(0, 0, 3)).toEqual([0, 0.5, 1]);
		expect(niceTicks(5, 5, 2)).toEqual([0, 5]);
	});
});

describe("fittedTicks", () => {
	test("rounds each end outward to the range's order of magnitude", () => {
		expect(fittedTicks(1160, 1450)).toEqual([1100, 1500]);
		expect(fittedTicks(820, 1450)).toEqual([800, 1500]);
		expect(fittedTicks(0.12, 0.47)).toEqual([0.1, 0.5]);
	});

	test("covers the data and never starts at 0 for positive data far from it", () => {
		const [lo, hi] = fittedTicks(1180, 1520);
		expect(lo).toBeLessThanOrEqual(1180);
		expect(hi).toBeGreaterThanOrEqual(1520);
		expect(lo).toBeGreaterThan(0);
	});

	test("a flat domain widens like niceTicks", () => {
		expect(fittedTicks(5, 5)).toEqual([0, 5]);
		expect(fittedTicks(0, 0)).toEqual([0, 1]);
	});
});

describe("linearScale", () => {
	test("maps and inverts", () => {
		const scale = linearScale([0, 1500], [66, 0]);
		expect(scale(0)).toBe(66);
		expect(scale(1500)).toBe(0);
		expect(scale(750)).toBe(33);
		expect(scale.invert(33)).toBe(750);
	});

	test("a flat domain maps to the range midpoint", () => {
		const scale = linearScale([7, 7], [0, 100]);
		expect(scale(7)).toBe(50);
		expect(scale.invert(80)).toBe(7);
	});
});

describe("formatting", () => {
	test("formatCompact", () => {
		expect(formatCompact(0)).toBe("0");
		expect(formatCompact(750)).toBe("750");
		expect(formatCompact(1000)).toBe("1k");
		expect(formatCompact(1500)).toBe("1.5k");
		expect(formatCompact(12_345)).toBe("12.3k");
		expect(formatCompact(999_999)).toBe("1M");
		expect(formatCompact(2_000_000)).toBe("2M");
		expect(formatCompact(-1500)).toBe("-1.5k");
		expect(formatCompact(0.25)).toBe("0.25");
	});

	test("formatNumber groups thousands", () => {
		expect(formatNumber(1450)).toBe("1,450");
	});

	test("formatDay is a UTC day label", () => {
		expect(formatDay(Date.UTC(2026, 10, 24))).toBe("24 nov");
	});

	test("paths", () => {
		const points: [number, number][] = [
			[0, 10],
			[50, 5],
			[100, 0],
		];
		expect(linePath(points)).toBe("M0 10 L50 5 L100 0");
		expect(areaPath(points, 66)).toBe("M0 10 L50 5 L100 0 L100 66 L0 66Z");
		expect(areaPath([], 66)).toBe("");
	});
});
