import { describe, expect, test } from "bun:test";
import { activeRange, caretSelection, insertAt, layoutOf, lengthOf, sanitize, showsCaret, slotsOf } from "./otp-model";

describe("sanitize", () => {
	test("numeric keeps digits only", () => {
		expect(sanitize("12 3-45a6")).toBe("123456");
	});

	test("alphanumeric uppercases and drops punctuation", () => {
		expect(sanitize("ab-12 c!", "alphanumeric")).toBe("AB12C");
		expect(sanitize("", "numeric")).toBe("");
	});
});

describe("insertAt", () => {
	test("a paste into the middle of a half-filled code replaces the selection and clips to length", () => {
		expect(insertAt("1234", { start: 2, end: 2 }, "5678", 6)).toEqual({ value: "125678", caret: 6 });
		expect(insertAt("1234", { start: 1, end: 3 }, "9", 6)).toEqual({ value: "194", caret: 2 });
	});

	test("typing at the append position adds one character; a full code ignores more", () => {
		expect(insertAt("12", { start: 2, end: 2 }, "3", 6)).toEqual({ value: "123", caret: 3 });
		expect(insertAt("123456", { start: 6, end: 6 }, "7", 6)).toEqual({ value: "123456", caret: 6 });
	});

	test("an out-of-range selection is clamped to the value", () => {
		expect(insertAt("12", { start: 9, end: 12 }, "3", 6)).toEqual({ value: "123", caret: 3 });
	});
});

describe("caretSelection and activeRange", () => {
	test("a caret before the append position selects that one character", () => {
		expect(caretSelection(4, 1)).toEqual({ start: 1, end: 2 });
		expect(caretSelection(4, 4)).toEqual({ start: 4, end: 4 });
		expect(caretSelection(4, 99)).toEqual({ start: 4, end: 4 });
	});

	test("a collapsed caret maps to a 1-character slot, and a full value to the last slot", () => {
		expect(activeRange("4829", { start: 4, end: 4 }, 6, true)).toEqual({ start: 4, end: 5 });
		expect(activeRange("123456", { start: 6, end: 6 }, 6, true)).toEqual({ start: 5, end: 6 });
	});

	test("a range maps to the slots it covers, and unfocused maps to nothing", () => {
		expect(activeRange("4829", { start: 0, end: 4 }, 6, true)).toEqual({ start: 0, end: 4 });
		expect(activeRange("4829", { start: 4, end: 4 }, 6, false)).toBeNull();
		expect(activeRange("", { start: 0, end: 0 }, 0, true)).toBeNull();
	});

	test("the fake caret shows only on one empty slot", () => {
		expect(showsCaret("4829", activeRange("4829", { start: 4, end: 4 }, 6, true))).toBe(true);
		expect(showsCaret("4829", activeRange("4829", { start: 1, end: 2 }, 6, true))).toBe(false);
		expect(showsCaret("123456", activeRange("123456", { start: 6, end: 6 }, 6, true))).toBe(false);
	});
});

describe("groups", () => {
	test("[3, 3] gives length 6 in two groups, and [4] gives 4 in one", () => {
		expect(lengthOf([3, 3])).toBe(6);
		expect(layoutOf([3, 3])).toEqual([
			{ offset: 0, indexes: [0, 1, 2] },
			{ offset: 3, indexes: [3, 4, 5] },
		]);
		expect(lengthOf([4])).toBe(4);
		expect(layoutOf([4])).toEqual([{ offset: 0, indexes: [0, 1, 2, 3] }]);
	});

	test("empty and non-positive groups are dropped", () => {
		expect(layoutOf([0, 2, -1])).toEqual([{ offset: 0, indexes: [0, 1] }]);
		expect(lengthOf([])).toBe(0);
	});

	test("slotsOf pads an unfilled code with empty slots", () => {
		expect(slotsOf("48", 4)).toEqual(["4", "8", "", ""]);
	});
});
