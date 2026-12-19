import { describe, expect, test } from "bun:test";
import { templateParts, traceOf, type SettingLayerSet, type SettingLayers } from "./setting-trace-model";

const set = (scope: string, value: number): SettingLayerSet<number> => ({
	kind: "set",
	scope,
	name: scope,
	value,
});
const inherit = (scope: string) => ({ kind: "inherit" as const, scope, name: scope });

describe("traceOf", () => {
	test("the demo fixture resolves to team: overridden, overridden, source, inherits", () => {
		const layers: SettingLayers<number> = [set("default", 1), set("org", 2), set("team", 3), inherit("project")];
		const trace = traceOf(layers);
		expect(trace.effective).toBe(3);
		expect(trace.sourceIndex).toBe(2);
		expect(trace.source.scope).toBe("team");
		expect(trace.rows.map((row) => row.status)).toEqual(["overridden", "overridden", "source", "inherits"]);
	});

	test("a later set layer moves the source", () => {
		const layers: SettingLayers<number> = [set("default", 1), set("org", 2), set("team", 3), set("project", 4)];
		const trace = traceOf(layers);
		expect(trace.effective).toBe(4);
		expect(trace.sourceIndex).toBe(3);
		expect(trace.rows.map((row) => row.status)).toEqual(["overridden", "overridden", "overridden", "source"]);
	});

	test("all-inherit after the base makes the base the source", () => {
		const layers: SettingLayers<number> = [set("default", 1), inherit("org"), inherit("team")];
		const trace = traceOf(layers);
		expect(trace.effective).toBe(1);
		expect(trace.sourceIndex).toBe(0);
		expect(trace.rows.map((row) => row.status)).toEqual(["source", "inherits", "inherits"]);
	});

	test("a base-only list is its own source", () => {
		expect(traceOf([set("default", 7)]).rows.map((row) => row.status)).toEqual(["source"]);
	});

	test("an inherit layer between two set layers still inherits", () => {
		const layers: SettingLayers<number> = [set("default", 1), inherit("org"), set("team", 3)];
		expect(traceOf(layers).rows.map((row) => row.status)).toEqual(["overridden", "inherits", "source"]);
	});
});

describe("templateParts", () => {
	test("keeps literals and marks each substituted token", () => {
		expect(templateParts("from {scope} · {name}", { scope: "team", name: "Platform" })).toEqual([
			{ text: "from ", token: null },
			{ text: "team", token: "scope" },
			{ text: " · ", token: null },
			{ text: "Platform", token: "name" },
		]);
	});

	test("an unknown token is left as written", () => {
		expect(templateParts("{nope}", {})).toEqual([{ text: "{nope}", token: "nope" }]);
	});
});
