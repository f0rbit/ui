import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "../../test/solid";
import { Stat } from "./stat";
import { StatStrip } from "./stat-strip";

afterEach(cleanup);

describe("StatStrip", () => {
	test("renders a named group of stats from items, with column vars", () => {
		const screen = render(() => (
			<StatStrip
				label="totals"
				columns={3}
				items={[
					{ value: "12", label: "runs", delta: { value: "+2", tone: "success", direction: "up" } },
					{ value: "1", label: "failed" },
				]}
			/>
		));
		const group = screen.getByRole("group", { name: "totals" });
		expect(group.classList.contains("stat-strip")).toBe(true);
		expect(group.style.getPropertyValue("--stat-strip-columns")).toBe("3");
		expect(group.style.getPropertyValue("--stat-strip-columns-narrow")).toBe("2");
		expect(group.querySelectorAll(".stat")).toHaveLength(2);
		const delta = group.querySelector(".stat-delta");
		expect(delta?.getAttribute("data-tone")).toBe("success");
		expect(delta?.textContent).toBe("+2");
		expect(delta?.querySelector(".stat-delta-arrow svg.icon")?.getAttribute("width")).toBe("1em");
		expect(delta?.querySelector(".stat-delta-arrow")?.getAttribute("aria-hidden")).toBe("true");
	});

	test("takes Stat children and a narrow column count no wider than columns", () => {
		const screen = render(() => (
			<StatStrip label="one" columns={1}>
				<Stat value="3" label="errors" data-testid="errors" />
			</StatStrip>
		));
		expect(screen.getByTestId("errors").textContent).toBe("3errors");
		expect(screen.getByRole("group").style.getPropertyValue("--stat-strip-columns-narrow")).toBe("1");
	});

	test("a delta without tone or direction has neither attribute nor arrow", () => {
		const screen = render(() => <Stat value="3" label="errors" delta={{ value: "same as yesterday" }} />);
		const delta = screen.getByText("same as yesterday");
		expect(delta.hasAttribute("data-tone")).toBe(false);
		expect(delta.querySelector(".stat-delta-arrow")).toBeNull();
	});
});
