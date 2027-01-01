import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import { iconMasks } from "../scripts/icon-masks";

describe("docs-kit icon masks", () => {
	test("every icon the stylesheet uses is a known one, drawn from the shared paths", async () => {
		const css = await Bun.file(resolve(import.meta.dirname, "../src/styles/docs-kit.css")).text();
		const masks = iconMasks(css);
		for (const name of ["arrow-left", "arrow-right", "arrow-up-right", "chevron-right"]) {
			expect(masks).toContain(`--docs-icon-${name}: url("data:image/svg+xml,%3Csvg`);
		}
		expect(masks).not.toContain("unknown-icon");
	});
});
