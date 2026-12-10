import { describe, expect, test } from "bun:test";
import { nearestScrollLeft, overflowEdges } from "./tab-list-scroll";

describe("overflowEdges", () => {
	test("returns undefined when the content fits", () => {
		expect(overflowEdges({ scroll_left: 0, scroll_width: 400, client_width: 400 })).toBeUndefined();
	});

	test("sub-pixel overflow within the 1px tolerance reads as no overflow", () => {
		expect(overflowEdges({ scroll_left: 0.5, scroll_width: 401, client_width: 400 })).toBeUndefined();
	});

	test("a scrolled start edge hides tabs on the left", () => {
		expect(overflowEdges({ scroll_left: 99.5, scroll_width: 500, client_width: 400 })).toBe("start");
	});

	test("an unscrolled end edge hides tabs on the right", () => {
		expect(overflowEdges({ scroll_left: 0, scroll_width: 500, client_width: 400 })).toBe("end");
	});

	test("a middle scroll position hides tabs on both edges", () => {
		expect(overflowEdges({ scroll_left: 50, scroll_width: 500, client_width: 400 })).toBe("both");
	});

	test("a scroll offset within 1px of an edge reads as that edge only", () => {
		// 1px of hidden content at the start is within tolerance; the end still overflows.
		expect(overflowEdges({ scroll_left: 1, scroll_width: 500, client_width: 400 })).toBe("end");
		// 1px from the far end: only the start edge has hidden tabs.
		expect(overflowEdges({ scroll_left: 99, scroll_width: 500, client_width: 400 })).toBe("start");
	});
});

describe("nearestScrollLeft", () => {
	test("keeps the scroll position when the tab already fits in the viewport", () => {
		expect(nearestScrollLeft({ start: 100, size: 80, scroll_left: 50, viewport: 400 })).toBe(50);
	});

	test("flushes a tab left of the viewport against its left edge", () => {
		expect(nearestScrollLeft({ start: 100, size: 80, scroll_left: 150, viewport: 400 })).toBe(100);
	});

	test("flushes a tab right of the viewport against its right edge", () => {
		expect(nearestScrollLeft({ start: 450, size: 80, scroll_left: 100, viewport: 400 })).toBe(130);
	});

	test("never returns a negative scroll position", () => {
		expect(nearestScrollLeft({ start: 0, size: 10, scroll_left: 50, viewport: 400 })).toBe(0);
		expect(nearestScrollLeft({ start: 0, size: 0, scroll_left: 0, viewport: 0 })).toBe(0);
	});
});
