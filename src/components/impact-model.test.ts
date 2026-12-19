import { describe, expect, test } from "bun:test";
import { impactRows, impactSummary, type ImpactExpanded, type ImpactInput, type ImpactMember } from "./impact-model";

const person = (name: string): ImpactMember => ({ id: name.toLowerCase().replaceAll(" ", "-"), name });

const closed: ImpactExpanded = { added: false, unchanged: false };

const DEMO: ImpactInput = {
	removed: [{ id: "kai", name: "Kai Brennan", role: "guest" }],
	added: [
		"Aiko Tanaka",
		"Ben Carter",
		"Chloé Martin",
		"Dev Patel",
		"Elif Yılmaz",
		"Felix Braun",
		"Grace Liu",
		"Hugo Lambert",
		"Inès Costa",
	].map(person),
	unchanged: ["Priya Raman", "Jonas Weber", "Mateo Silva", "Noah Kim", "Lena Ortiz", "Sam Okafor"].map(person),
	unchangedSummary: "Platform team",
};

const shape = (input: ImpactInput, expanded: ImpactExpanded = closed) =>
	impactRows(input, expanded).map((row) => (row.kind === "fold" ? `fold(${String(row.count)})` : row.kind));

describe("impactSummary", () => {
	test("counts each group", () => {
		expect(impactSummary(DEMO)).toEqual({ removed: 1, added: 9, unchanged: 6 });
	});

	test("an empty input counts zero", () => {
		expect(impactSummary({ removed: [], added: [], unchanged: [] })).toEqual({ removed: 0, added: 0, unchanged: 0 });
	});
});

describe("impactRows", () => {
	test("the demo fixture is removed(1), added(4), fold(5), fold(6)", () => {
		expect(shape(DEMO)).toEqual(["removed", "added", "added", "added", "added", "fold(5)", "fold(6)"]);
	});

	test("the added fold previews the first three hidden names, the unchanged fold uses its summary", () => {
		const folds = impactRows(DEMO, closed).filter((row) => row.kind === "fold");
		expect(folds.map((row) => row.preview)).toEqual(["Elif Yılmaz, Felix Braun, Grace Liu…", "Platform team"]);
	});

	test("the default unchanged preview is the first three names and an ellipsis", () => {
		const fold = impactRows({ ...DEMO, unchangedSummary: undefined }, closed).at(-1);
		expect(fold?.kind === "fold" ? fold.preview : "").toBe("Priya Raman, Jonas Weber, Mateo Silva…");
	});

	test("a preview of three or fewer names has no ellipsis", () => {
		const fold = impactRows({ ...DEMO, added: DEMO.added.slice(0, 6), unchangedSummary: undefined }, closed).find(
			(row) => row.kind === "fold" && row.group === "added",
		);
		expect(fold?.kind === "fold" ? fold.preview : "").toBe("Elif Yılmaz, Felix Braun");
	});

	test("with addedVisible at or above the added count there is no added fold", () => {
		expect(shape({ ...DEMO, addedVisible: 9 })).toEqual([
			"removed",
			...Array.from({ length: 9 }, () => "added"),
			"fold(6)",
		]);
		expect(shape({ ...DEMO, addedVisible: 50 }).includes("fold(5)")).toBe(false);
	});

	test("empty groups leave no rows", () => {
		expect(shape({ removed: [], added: [], unchanged: [] })).toEqual([]);
		expect(shape({ ...DEMO, removed: [], unchanged: [] }).filter((kind) => kind === "removed")).toEqual([]);
		expect(shape({ ...DEMO, unchanged: [] }).some((kind) => kind === "fold(6)")).toBe(false);
	});

	test("an open fold keeps its row and the hidden people follow it", () => {
		const rows = shape(DEMO, { added: true, unchanged: false });
		expect(rows).toEqual([
			"removed",
			"added",
			"added",
			"added",
			"added",
			"fold(5)",
			"added",
			"added",
			"added",
			"added",
			"added",
			"fold(6)",
		]);
		expect(shape(DEMO, { added: false, unchanged: true }).slice(-7)).toEqual([
			"fold(6)",
			"unchanged",
			"unchanged",
			"unchanged",
			"unchanged",
			"unchanged",
			"unchanged",
		]);
	});

	test("a negative addedVisible hides every added person behind the fold", () => {
		expect(shape({ ...DEMO, addedVisible: -3 }).slice(0, 2)).toEqual(["removed", "fold(9)"]);
	});
});
