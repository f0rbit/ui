import { describe, expect, test } from "bun:test";
import { ariaBool } from "./aria";

describe("ariaBool", () => {
	test("maps booleans to their aria strings", () => {
		expect(ariaBool(true)).toBe("true");
		expect(ariaBool(false)).toBe("false");
	});

	test("narrows to the strict aria union @solidjs/web requires", () => {
		const attr: "true" | "false" = ariaBool(true);
		expect(attr === "true").toBe(true);
	});
});
