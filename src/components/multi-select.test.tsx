import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { Modal, ModalBody } from "./modal";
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

	test("an outside pointerdown closes the menu", () => {
		const { screen } = openMenu();
		fireEvent.pointerDown(document.body);
		expect(optionsOf(screen)).toHaveLength(0);
	});
});

describe("MultiSelect next to a Modal", () => {
	/** A MultiSelect inside an open Modal: the Escape-stop contract with Modal. */
	const modalMultiSelect = () => {
		const [modalOpen, setModalOpen] = createSignal(false);
		const screen = render(() => (
			<>
				<button type="button" onClick={() => setModalOpen(true)}>
					open modal
				</button>
				<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
					<ModalBody>
						<MultiSelect options={options} value={[]} onChange={() => {}} />
					</ModalBody>
				</Modal>
			</>
		));
		return within(screen.baseElement);
	};

	test("inside an open Modal, one Escape closes only the MultiSelect, the second closes the Modal", () => {
		const base = modalMultiSelect();
		fireEvent.click(base.getByRole("button", { name: "open modal" }));
		const toggle = base.getByRole("button", { name: "Add" });
		fireEvent.click(toggle);
		expect(base.queryAllByRole("option")).toHaveLength(3);

		fireEvent.keyDown(toggle, { key: "Escape" });
		expect(base.queryAllByRole("option")).toHaveLength(0);
		expect(document.querySelector("dialog")).not.toBeNull();

		fireEvent.keyDown(document, { key: "Escape" });
		expect(document.querySelector("dialog")).toBeNull();
	});

	test("arrows pressed in another MultiSelect don't move this one's highlight", () => {
		const other: MultiSelectOption[] = [{ value: "delta", label: "Delta" }];
		const first = render(() => <MultiSelect options={options} value={[]} onChange={() => {}} />);
		const second = render(() => <MultiSelect options={other} value={[]} onChange={() => {}} />);
		fireEvent.click(within(first.container).getByRole("button", { name: "Add" }));
		fireEvent.click(within(second.container).getByRole("button", { name: "Add" }));

		fireEvent.keyDown(within(first.container).getByRole("button", { name: "Done" }), { key: "ArrowDown" });
		expect(first.container.querySelectorAll("[data-highlighted]")).toHaveLength(1);

		fireEvent.keyDown(within(second.container).getByRole("button", { name: "Done" }), { key: "ArrowDown" });
		expect(second.container.querySelectorAll("[data-highlighted]")).toHaveLength(1);
		expect(first.container.querySelectorAll("[data-highlighted]")).toHaveLength(1);
	});
});
