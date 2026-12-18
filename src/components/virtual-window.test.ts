import { describe, expect, test } from "bun:test";
import { maxScrollTop, scrollTopToReveal, virtualWindow } from "./virtual-window";

describe("virtualWindow", () => {
	test("count 0 gives an empty window", () => {
		expect(virtualWindow({ scrollTop: 40, height: 100, rowHeight: 10, count: 0 })).toEqual({
			start: 0,
			end: 0,
			padTop: 0,
			padBottom: 0,
		});
	});

	test("scrollTop 0 renders the first band", () => {
		expect(virtualWindow({ scrollTop: 0, height: 100, rowHeight: 10, count: 100, overscan: 0 })).toEqual({
			start: 0,
			end: 10,
			padTop: 0,
			padBottom: 900,
		});
	});

	test("mid-scroll window includes the partially visible rows", () => {
		// scrollTop 25 sits inside row 2; the viewport reaches into row 12.
		expect(virtualWindow({ scrollTop: 25, height: 100, rowHeight: 10, count: 100, overscan: 0 })).toEqual({
			start: 2,
			end: 13,
			padTop: 20,
			padBottom: 870,
		});
	});

	test("overscan extends the band on both sides", () => {
		expect(virtualWindow({ scrollTop: 25, height: 100, rowHeight: 10, count: 100, overscan: 2 })).toEqual({
			start: 0,
			end: 15,
			padTop: 0,
			padBottom: 850,
		});
	});

	test("overscan clamps at the start", () => {
		expect(virtualWindow({ scrollTop: 5, height: 100, rowHeight: 10, count: 100, overscan: 5 }).start).toBe(0);
	});

	test("overscan clamps at the end", () => {
		const tail = virtualWindow({ scrollTop: 80, height: 20, rowHeight: 10, count: 10, overscan: 5 });
		expect(tail.end).toBe(10);
		expect(tail.padBottom).toBe(0);
	});

	test("scrollTop past the end clamps to the last rows", () => {
		const tail = virtualWindow({ scrollTop: 1000, height: 100, rowHeight: 10, count: 10, overscan: 3 });
		expect(tail.start).toBe(7);
		expect(tail.end).toBe(10);
		expect(tail.padTop).toBe(70);
		expect(tail.padBottom).toBe(0);
	});

	test("negative scrollTop clamps to the first rows", () => {
		const head = virtualWindow({ scrollTop: -50, height: 100, rowHeight: 10, count: 100, overscan: 0 });
		expect(head.start).toBe(0);
		expect(head.end).toBe(10);
	});

	test("a non-positive rowHeight gives an empty window instead of NaN", () => {
		expect(virtualWindow({ scrollTop: 0, height: 100, rowHeight: 0, count: 10 })).toEqual({
			start: 0,
			end: 0,
			padTop: 0,
			padBottom: 0,
		});
	});
});

describe("maxScrollTop", () => {
	test("content taller than the viewport", () => {
		expect(maxScrollTop(100, 10, 50)).toBe(950);
	});

	test("content shorter than the viewport", () => {
		expect(maxScrollTop(10, 10, 100)).toBe(0);
	});

	test("count 0", () => {
		expect(maxScrollTop(0, 10, 100)).toBe(0);
	});
});

describe("scrollTopToReveal", () => {
	const args = { height: 100, rowHeight: 10, count: 100 };

	test("a visible row keeps the current offset", () => {
		expect(scrollTopToReveal(5, { ...args, scrollTop: 50 })).toBe(50);
	});

	test("a row above the viewport scrolls to its top", () => {
		expect(scrollTopToReveal(2, { ...args, scrollTop: 50 })).toBe(20);
	});

	test("a row below the viewport scrolls to its bottom edge", () => {
		expect(scrollTopToReveal(20, { ...args, scrollTop: 50 })).toBe(110);
	});

	test("a partially visible row scrolls to its bottom edge", () => {
		// Row 9 spans 90–100; the viewport ends at 150… row 14 spans 140–150, it sticks out.
		expect(scrollTopToReveal(14, { ...args, scrollTop: 50 })).toBe(50);
		expect(scrollTopToReveal(15, { ...args, scrollTop: 50 })).toBe(60);
	});

	test("clamps to the valid scroll range at both ends", () => {
		expect(scrollTopToReveal(0, { ...args, scrollTop: 50 })).toBe(0);
		expect(scrollTopToReveal(99, { ...args, scrollTop: 50 })).toBe(900);
	});
});
