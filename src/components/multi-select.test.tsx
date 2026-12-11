import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { MultiSelect, type MultiSelectOption } from "./multi-select";

afterEach(cleanup);

const options: MultiSelectOption[] = [
	{ value: "alpha", label: "Alpha", description: "first" },
	{ value: "beta", label: "Beta" },
	{ value: "gamma", label: "Gamma" },
];

/**
 * Open the menu the way a user does: click "Add", then drive the arrows from any element.
 * MultiSelect is controlled by `value`, so the test feeds onChange back into a signal —
 * otherwise a picked option would stay in the menu.
 */
const openMenu = (selected: string[] = []) => {
	const picked: string[] = [];
	const [value, setValue] = createSignal(selected);
	const screen = render(() => (
		<MultiSelect
			options={options}
			value={value()}
			onChange={(next) => {
				picked.push(...next);
				setValue(next);
			}}
		/>
	));
	const toggle = screen.getByRole("button", { name: "Add" });
	fireEvent.click(toggle);
	return { screen, toggle, picked };
};

const optionsOf = (screen: ReturnType<typeof render>) => within(screen.baseElement).queryAllByRole("option");

const highlighted = (screen: ReturnType<typeof render>) =>
	optionsOf(screen).filter((option) => option.hasAttribute("data-highlighted"));

describe("MultiSelect", () => {
	test("ArrowDown highlights exactly one option via data-highlighted, never the active class", () => {
		const { screen, toggle } = openMenu();
		expect(highlighted(screen)).toHaveLength(0);

		fireEvent.keyDown(toggle, { key: "ArrowDown" });
		const lit = highlighted(screen);
		expect(lit).toHaveLength(1);
		expect(lit.at(0)?.textContent).toContain("Alpha");
		for (const option of optionsOf(screen)) {
			expect(option.classList.contains("dropdown-item")).toBe(true);
			expect(option.classList.contains("active")).toBe(false);
		}
	});

	test("the highlight roves with the arrow keys", () => {
		const { screen, toggle } = openMenu();
		fireEvent.keyDown(toggle, { key: "ArrowDown" });
		fireEvent.keyDown(toggle, { key: "ArrowDown" });
		const lit = highlighted(screen);
		expect(lit).toHaveLength(1);
		expect(lit.at(0)?.textContent).toContain("Beta");
	});

	test("Enter activates the highlighted option and the menu drops it for its badge", () => {
		const { screen, toggle, picked } = openMenu();
		fireEvent.keyDown(toggle, { key: "ArrowDown" });
		fireEvent.keyDown(toggle, { key: "Enter" });
		expect(picked).toEqual(["alpha"]);
		expect(optionsOf(screen).map((option) => option.textContent)).toEqual(["Beta", "Gamma"]);
	});
});
