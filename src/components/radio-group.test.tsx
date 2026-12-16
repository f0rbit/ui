import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "../../test/solid";
import { createSignal } from "solid-js";
import { RadioGroup } from "./radio-group";

afterEach(cleanup);

const noop = () => undefined;

const options = [
	{ value: "staging", label: "Staging", description: "Deploys straight to staging" },
	{ value: "onebox", label: "Onebox" },
	{ value: "full", label: "Full", disabled: true },
];

const inputsOf = (root: Element) => [...root.querySelectorAll<HTMLInputElement>("input[type=radio]")];

const input = (root: Element, value: string): HTMLInputElement | null =>
	root.querySelector<HTMLInputElement>(`input[type="radio"][value="${value}"]`);

describe("RadioGroup", () => {
	test("renders a fieldset whose legend names the group, options carry their labels", () => {
		const screen = render(() => (
			<RadioGroup label="Rollout" name="rollout" value="onebox" onChange={noop} options={options} />
		));
		const group = screen.getByRole("group", { name: "Rollout" });
		expect(group.tagName).toBe("FIELDSET");
		expect(screen.getByRole("radio", { name: /Staging Deploys straight to staging/ })).toBeTruthy();
		expect(screen.getByRole("radio", { name: "Onebox" })).toBeTruthy();
		expect(input(screen.container, "onebox")?.checked).toBe(true);
		expect(input(screen.container, "onebox")?.name).toBe("rollout");
		expect(input(screen.container, "staging")?.checked).toBe(false);
		expect(screen.getByText("Deploys straight to staging").className).toBe("radio-description");
	});

	test("value undefined selects nothing", () => {
		const screen = render(() => <RadioGroup label="Rollout" value={undefined} onChange={noop} options={options} />);
		expect(inputsOf(screen.container).every((radio) => !radio.checked)).toBe(true);
	});

	test("clicking an option reports its value and moves the selection", () => {
		const [value, setValue] = createSignal<string | undefined>("staging");
		const seen: string[] = [];
		const screen = render(() => (
			<RadioGroup
				label="Rollout"
				value={value()}
				onChange={(picked_value) => {
					seen.push(picked_value);
					setValue(picked_value);
				}}
				options={options}
			/>
		));
		fireEvent.click(screen.getByRole("radio", { name: "Onebox" }));
		expect(seen).toEqual(["onebox"]);
		expect(value()).toBe("onebox");
		expect(input(screen.container, "onebox")?.checked).toBe(true);
		expect(input(screen.container, "staging")?.checked).toBe(false);
	});

	test("disabled options cannot be chosen; a disabled group disables every option", () => {
		let picked: string | undefined;
		const screen = render(() => (
			<RadioGroup
				label="Rollout"
				value="staging"
				onChange={(new_value) => {
					picked = new_value;
				}}
				options={options}
			/>
		));
		const full = input(screen.container, "full");
		expect(full?.disabled).toBe(true);
		fireEvent.click(screen.getByRole("radio", { name: "Full" }));
		expect(picked).toBeUndefined();
		expect(
			inputsOf(screen.container)
				.filter((radio) => radio.disabled)
				.map((radio) => radio.value),
		).toEqual(["full"]);

		const whole = render(() => (
			<RadioGroup label="Rollout" disabled value="staging" onChange={noop} options={options} />
		));
		expect(inputsOf(whole.container).every((radio) => radio.disabled)).toBe(true);
	});

	test("every radio shares one name; the default name is generated", () => {
		const named = render(() => (
			<RadioGroup label="Rollout" name="rollout" value="onebox" onChange={noop} options={options} />
		));
		const namedRadios = inputsOf(named.container);
		expect(new Set(namedRadios.map((radio) => radio.name))).toEqual(new Set(["rollout"]));

		const defaulted = render(() => (
			<RadioGroup
				label="Plan"
				value="a"
				onChange={noop}
				options={[
					{ value: "a", label: "A" },
					{ value: "b", label: "B" },
				]}
			/>
		));
		const defaultedRadios = inputsOf(defaulted.container);
		expect(defaultedRadios.at(0)?.name).not.toBe("");
		expect(new Set(defaultedRadios.map((radio) => radio.name)).size).toBe(1);
	});

	test("error marks the group class and aria-invalid on every input", () => {
		const screen = render(() => <RadioGroup label="Rollout" error value="onebox" onChange={noop} options={options} />);
		expect(screen.getByRole("group", { name: "Rollout" }).className).toContain("radio-group-error");
		expect(inputsOf(screen.container).every((radio) => radio.getAttribute("aria-invalid") === "true")).toBe(true);
	});

	test("orientation horizontal lays the options out in a row", () => {
		const screen = render(() => (
			<RadioGroup label="Rollout" orientation="horizontal" value="onebox" onChange={noop} options={options} />
		));
		const wrapper = screen.container.querySelector(".radio-group-options");
		expect(wrapper?.className).not.toContain("radio-group-horizontal");
		expect(screen.container.querySelector(".radio-group")?.className).toContain("radio-group-horizontal");
	});
});

describe("RadioGroup caption", () => {
	test("the legend is the shared caption and names the group, with no double label", () => {
		const screen = render(() => <RadioGroup label="Rollout" value="onebox" onChange={noop} options={options} />);
		const legend = screen.container.querySelector("legend");
		expect(legend?.classList.contains("field-caption"), "caption class").toBe(true);
		expect(legend?.textContent, "legend text").toBe("Rollout");
		expect(screen.getByRole("group", { name: "Rollout" }), "group name").toBeTruthy();
		// The per-option <label>s name the radios; nothing else labels the group twice.
		expect(
			[...screen.container.querySelectorAll("label")].every((el) => el.classList.contains("radio")),
			"option labels only",
		).toBe(true);
	});

	test("hideLabel keeps the legend as the accessible name but hides it visually", () => {
		const screen = render(() => (
			<RadioGroup label="Rollout" hideLabel value="onebox" onChange={noop} options={options} />
		));
		const legend = screen.container.querySelector("legend");
		expect(legend?.classList.contains("sr-only")).toBe(true);
		expect(legend?.classList.contains("field-caption")).toBe(false);
		expect(legend?.textContent).toBe("Rollout");
		expect(screen.getByRole("group", { name: "Rollout" })).toBeTruthy();
	});
});
