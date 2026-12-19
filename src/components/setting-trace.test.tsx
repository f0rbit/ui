import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, flush, render } from "../../test/solid";
import { createSignal } from "solid-js";
import { SettingTrace } from "./setting-trace";
import type { SettingLayerInherit, SettingLayers } from "./setting-trace-model";

afterEach(cleanup);

const LAYERS: SettingLayers<number> = [
	{ kind: "set", scope: "default", name: "Built-in", value: 1, setBy: "system" },
	{ kind: "set", scope: "org", name: "Halden", value: 2, setBy: "dana" },
	{ kind: "set", scope: "team", name: "Platform", value: 3, setBy: "priya" },
	{ kind: "inherit", scope: "project", name: "billing-api" },
];

const renderTrace = () =>
	render(() => <SettingTrace label="Required approvals" settingKey="deploy.approvals.required" layers={LAYERS} />);

const rowsOf = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>("tbody tr")];

describe("SettingTrace", () => {
	test("markup: caption is the label, row headers are th[scope=row], the total sits in a tfoot", () => {
		const { container } = renderTrace();
		expect(container.querySelector("caption")?.textContent).toBe("Required approvals");
		expect(container.querySelector("caption")?.classList.contains("sr-only")).toBe(true);
		const headers = [...container.querySelectorAll("tbody th")];
		expect(headers.length).toBe(4);
		expect(headers.every((th) => th.getAttribute("scope") === "row")).toBe(true);
		expect(headers.at(1)?.textContent).toBe("orgHalden");
		expect(container.querySelectorAll("thead th[scope='col']").length).toBe(4);
		expect(container.querySelector("tfoot")?.textContent.startsWith("Effective3")).toBe(true);
	});

	test("the derived statuses match the demo fixture: only the team row is the source", () => {
		const { container } = renderTrace();
		expect(rowsOf(container).map((row) => row.getAttribute("data-status"))).toEqual([
			"overridden",
			"overridden",
			"source",
			"inherits",
		]);
		expect(container.querySelectorAll(".setting-trace-row-source").length).toBe(1);
	});

	test("status words carry the meaning: badge for source/inherits, plain caption for overridden", () => {
		const { container } = renderTrace();
		const cells = rowsOf(container).map((row) => row.querySelector(".setting-trace-status"));
		expect(cells.map((cell) => cell?.textContent)).toEqual(["overridden", "overridden", "source", "inherits"]);
		expect(cells.at(2)?.querySelector(".badge-accent") === null).toBe(false);
		expect(cells.at(3)?.querySelector(".badge") === null).toBe(false);
		expect(cells.at(0)?.querySelector(".badge") === null).toBe(true);
	});

	test("an inheriting row shows a hidden dash, not a value", () => {
		const { container } = renderTrace();
		const cell = rowsOf(container).at(3)?.querySelector(".setting-trace-value");
		expect(cell?.textContent).toBe("—");
		expect(cell?.querySelector("[aria-hidden='true']") === null).toBe(false);
	});

	test("the footer names the source layer and the scope has its own capitalisable span", () => {
		const { container } = renderTrace();
		const from = container.querySelector("tfoot .setting-trace-setby");
		expect(from?.textContent).toBe("from team · Platform");
		expect(from?.querySelector(".setting-trace-from-scope")?.textContent).toBe("team");
	});

	test("Set by values render per layer", () => {
		const { container } = renderTrace();
		expect(rowsOf(container).map((row) => row.querySelector(".setting-trace-setby")?.textContent)).toEqual([
			"system",
			"dana",
			"priya",
			"",
		]);
	});

	test("format and text overrides apply", () => {
		const { container } = render(() => (
			<SettingTrace
				label="Approvals"
				layers={LAYERS}
				format={(value) => `${String(value)} approvers`}
				text={{ effective: "Total", from: "set by {name}" }}
			/>
		));
		expect(container.querySelector("tfoot")?.textContent).toBe("Total3 approversset by Platform");
		expect(container.querySelector("tbody .setting-trace-value")?.textContent).toBe("1 approvers");
	});

	test("changing the layers moves the source row", () => {
		const [layers, setLayers] = createSignal<SettingLayers<number>>(LAYERS);
		const { container } = render(() => <SettingTrace label="Approvals" layers={layers()} />);
		setLayers([LAYERS[0], { kind: "set", scope: "org", name: "Halden", value: 5 }]);
		flush();
		expect(rowsOf(container).map((row) => row.getAttribute("data-status"))).toEqual(["overridden", "source"]);
		expect(container.querySelector("tfoot")?.textContent.startsWith("Effective5")).toBe(true);
	});

	test("the key line is omitted without settingKey", () => {
		const { container } = render(() => <SettingTrace label="Approvals" layers={LAYERS} />);
		expect(container.querySelector(".setting-trace-key") === null).toBe(true);
	});

	test("typing: a layers list whose base is inherit does not compile", () => {
		const inheritLayer: SettingLayerInherit = { kind: "inherit", scope: "default", name: "Built-in" };
		// @ts-expect-error the base layer must be set
		const screen = render(() => <SettingTrace label="Approvals" layers={[inheritLayer]} />);
		expect(screen.container.querySelector("table") === null).toBe(false);
	});
});
