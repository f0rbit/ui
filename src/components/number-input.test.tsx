import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "../../test/solid";
import { createSignal } from "solid-js";
import { NumberInput, snapValue, stepValue } from "./number-input";

afterEach(cleanup);

const inputOf = (container: HTMLElement) => {
	const el = container.querySelector<HTMLInputElement>(".number-input-field");
	expect(el).toBeInstanceOf(HTMLInputElement);
	return el as HTMLInputElement;
};

const buttonOf = (container: HTMLElement, label: string) =>
	container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

const type = (input: HTMLInputElement, text: string) => {
	input.value = text;
	fireEvent.input(input);
};

describe("stepValue", () => {
	const bounds = { min: 0, max: 1, step: 0.1 };

	test("undoes float error in the step arithmetic", () => {
		expect(stepValue(0.1, 1, bounds)).toBe(0.2);
		expect(stepValue(0.2, 1, bounds)).toBe(0.3);
		expect(stepValue(0.3, -1, bounds)).toBe(0.2);
	});

	test("clamps at the bounds", () => {
		expect(stepValue(0.95, 1, bounds)).toBe(1);
		expect(stepValue(1, 1, bounds)).toBe(1);
		expect(stepValue(0, -1, bounds)).toBe(0);
	});

	test("steps a null toward the near end", () => {
		expect(stepValue(null, 1, bounds)).toBe(0);
		expect(stepValue(null, -1, bounds)).toBe(1);
	});

	test("returns null for inverted bounds", () => {
		expect(stepValue(1, 1, { min: 5, max: 0, step: 1 })).toBeNull();
		expect(stepValue(null, 1, { min: 5, max: 0, step: 1 })).toBeNull();
	});
});

describe("snapValue", () => {
	test("snaps to the nearest grid value and clamps", () => {
		const bounds = { min: 0, max: 10, step: 0.5 };
		expect(snapValue(1.9, bounds)).toBe(2);
		expect(snapValue(9.8, bounds)).toBe(10);
		expect(snapValue(5, { min: 0, max: 1, step: 0.5 })).toBe(1);
	});

	test("rejects non-finite values and inverted bounds", () => {
		expect(snapValue(Number.NaN, { min: 0, max: 10, step: 1 })).toBeNull();
		expect(snapValue(1, { min: 5, max: 0, step: 1 })).toBeNull();
	});
});

describe("NumberInput rendering", () => {
	test("renders a labelled spinbutton with Input's field chrome", () => {
		const screen = render(() => <NumberInput label="replicas" value={4} min={0} max={12} onChange={noop} />);
		const input = inputOf(screen.container);
		expect(input.type).toBe("text");
		expect(input.inputMode).toBe("decimal");
		expect(input.getAttribute("role")).toBe("spinbutton");
		expect(input.getAttribute("aria-label")).toBe("replicas");
		expect(input.getAttribute("aria-valuenow")).toBe("4");
		expect(input.getAttribute("aria-valuemin")).toBe("0");
		expect(input.getAttribute("aria-valuemax")).toBe("12");
		expect(input.value).toBe("4");
	});

	test("shows a null value as an empty field without aria-valuenow", () => {
		const screen = render(() => <NumberInput label="share" value={null} onChange={noop} />);
		const input = inputOf(screen.container);
		expect(input.value).toBe("");
		expect(input.hasAttribute("aria-valuenow")).toBe(false);
	});

	test("error sets the error class and aria-invalid", () => {
		const screen = render(() => <NumberInput label="port" value={1} onChange={noop} error />);
		expect(screen.container.querySelector(".number-input-box.number-input-error")).not.toBeNull();
		expect(inputOf(screen.container).getAttribute("aria-invalid")).toBe("true");
	});

	test("custom format controls the display and valuetext", () => {
		const screen = render(() => (
			<NumberInput label="ratio" value={0.25} format={(v) => `${String(Math.round(v * 100))}%`} onChange={noop} />
		));
		const input = inputOf(screen.container);
		expect(input.value).toBe("25%");
		expect(input.getAttribute("aria-valuetext")).toBe("25%");
	});
});

describe("NumberInput caption", () => {
	test("the caption renders above the field and names the spinbutton, with no double label", () => {
		const screen = render(() => <NumberInput label="replicas" value={4} onChange={noop} />);
		const caption = screen.container.querySelector(".field-caption");
		expect(caption?.textContent).toBe("replicas");
		expect(screen.getByRole("spinbutton", { name: "replicas" })).toBeTruthy();
		expect(screen.container.querySelector("label")).toBeNull();
	});

	test("hideLabel hides the caption but keeps the accessible name", () => {
		const screen = render(() => <NumberInput label="replicas" value={4} hideLabel onChange={noop} />);
		expect(screen.container.querySelector(".field-caption")).toBeNull();
		expect(screen.getByRole("spinbutton", { name: "replicas" })).toBeTruthy();
	});
});

describe("NumberInput commit", () => {
	test("a typed number commits on blur with clamp and step-snap", () => {
		const [value, setValue] = createSignal<number | null>(0);
		const changes: Array<number | null> = [];
		const screen = render(() => (
			<NumberInput
				label="weight"
				min={0}
				max={10}
				step={0.5}
				value={value()}
				onChange={(next) => {
					changes.push(next);
					setValue(next);
				}}
			/>
		));
		const input = inputOf(screen.container);
		type(input, "2.6");
		fireEvent.blur(input);
		expect(changes).toEqual([2.5]);
		expect(Number(input.value)).toBe(2.5);
	});

	test("typing garbage then blurring reverts without a change", () => {
		const [value, setValue] = createSignal<number | null>(4);
		const changes: Array<number | null> = [];
		const screen = render(() => (
			<NumberInput
				label="replicas"
				value={value()}
				onChange={(next) => {
					changes.push(next);
					setValue(next);
				}}
			/>
		));
		const input = inputOf(screen.container);
		type(input, "not-a-number");
		expect(input.value).toBe("not-a-number");
		fireEvent.blur(input);
		expect(changes).toEqual([]);
		expect(value()).toBe(4);
		expect(input.value).toBe("4");
	});

	test("clearing the field and blurring commits null", () => {
		const [value, setValue] = createSignal<number | null>(4);
		const changes: Array<number | null> = [];
		const screen = render(() => (
			<NumberInput
				label="replicas"
				value={value()}
				onChange={(next) => {
					changes.push(next);
					setValue(next);
				}}
			/>
		));
		const input = inputOf(screen.container);
		type(input, "");
		fireEvent.blur(input);
		expect(changes).toEqual([null]);
		expect(value()).toBeNull();
		expect(input.value).toBe("");
	});

	test("a whitespace-only edit commits null like an empty one", () => {
		const [value, setValue] = createSignal<number | null>(0.5);
		const changes: Array<number | null> = [];
		const screen = render(() => (
			<NumberInput
				label="share"
				min={0}
				max={1}
				value={value()}
				onChange={(next) => {
					changes.push(next);
					setValue(next);
				}}
			/>
		));
		const input = inputOf(screen.container);
		type(input, "   ");
		fireEvent.keyDown(input, { key: "Enter" });
		expect(changes).toEqual([null]);
		expect(input.value).toBe("");
	});

	test("clearing when the value is already null fires no change", () => {
		const changes: Array<number | null> = [];
		const screen = render(() => <NumberInput label="share" value={null} onChange={(next) => changes.push(next)} />);
		const input = inputOf(screen.container);
		type(input, "");
		fireEvent.blur(input);
		expect(changes).toEqual([]);
		expect(input.value).toBe("");
	});

	test("Enter commits like blur", () => {
		const [value, setValue] = createSignal<number | null>(0);
		const changes: Array<number | null> = [];
		const screen = render(() => (
			<NumberInput
				label="weight"
				min={0}
				max={10}
				value={value()}
				onChange={(next) => {
					changes.push(next);
					setValue(next);
				}}
			/>
		));
		const input = inputOf(screen.container);
		type(input, "7");
		fireEvent.keyDown(input, { key: "Enter" });
		expect(changes).toEqual([7]);
		expect(Number(input.value)).toBe(7);
	});

	test("a custom parse owns what counts as a number", () => {
		const changes: Array<number | null> = [];
		const screen = render(() => (
			<NumberInput
				label="ratio"
				min={0}
				max={1}
				step={0.05}
				value={0.2}
				parse={(text) => {
					const parsed = Number(text.replace("%", ""));
					return Number.isFinite(parsed) ? parsed / 100 : null;
				}}
				onChange={(next) => changes.push(next)}
			/>
		));
		const input = inputOf(screen.container);
		type(input, "50%");
		fireEvent.blur(input);
		expect(changes).toEqual([0.5]);
	});
});

describe("NumberInput keyboard", () => {
	test("arrows step by one", () => {
		const [value, setValue] = createSignal<number | null>(2);
		const changes: Array<number | null> = [];
		const screen = render(() => (
			<NumberInput
				label="count"
				min={0}
				max={10}
				value={value()}
				onChange={(next) => {
					changes.push(next);
					setValue(next);
				}}
			/>
		));
		const input = inputOf(screen.container);
		fireEvent.keyDown(input, { key: "ArrowUp" });
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(changes).toEqual([3, 2]);
	});

	test("PageUp/PageDown step by ten and Home/End jump to the bounds", () => {
		const [value, setValue] = createSignal<number | null>(5);
		const changes: Array<number | null> = [];
		const screen = render(() => (
			<NumberInput
				label="count"
				min={0}
				max={100}
				value={value()}
				onChange={(next) => {
					changes.push(next);
					setValue(next);
				}}
			/>
		));
		const input = inputOf(screen.container);
		fireEvent.keyDown(input, { key: "PageUp" });
		fireEvent.keyDown(input, { key: "PageDown" });
		fireEvent.keyDown(input, { key: "Home" });
		fireEvent.keyDown(input, { key: "End" });
		expect(changes).toEqual([15, 5, 0, 100]);
	});

	test("a pending edit steps from its parsed value and reverts on garbage", () => {
		const [value, setValue] = createSignal<number | null>(2);
		const changes: Array<number | null> = [];
		const screen = render(() => (
			<NumberInput
				label="count"
				min={0}
				max={10}
				value={value()}
				onChange={(next) => {
					changes.push(next);
					setValue(next);
				}}
			/>
		));
		const input = inputOf(screen.container);
		type(input, "5");
		fireEvent.keyDown(input, { key: "ArrowUp" });
		expect(changes).toEqual([6]);
		expect(Number(input.value)).toBe(6);

		type(input, "oops");
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(changes).toEqual([6, 10]);
		expect(Number(input.value)).toBe(10);
	});

	test("arrows from a null value go to min and max", () => {
		const changes: Array<number | null> = [];
		const screen = render(() => (
			<NumberInput label="count" min={1} max={9} value={null} onChange={(next) => changes.push(next)} />
		));
		const input = inputOf(screen.container);
		fireEvent.keyDown(input, { key: "ArrowUp" });
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(changes).toEqual([1, 9]);
	});
});

describe("NumberInput steppers", () => {
	test("click steps by one and is labelled", () => {
		const [value, setValue] = createSignal<number | null>(2);
		const changes: Array<number | null> = [];
		const screen = render(() => (
			<NumberInput
				label="count"
				min={0}
				max={10}
				value={value()}
				onChange={(next) => {
					changes.push(next);
					setValue(next);
				}}
			/>
		));
		expect(screen.getByRole("button", { name: "Decrease" })).toBeDefined();
		expect(screen.getByRole("button", { name: "Increase" })).toBeDefined();
		const down = buttonOf(screen.container, "Decrease");
		const up = buttonOf(screen.container, "Increase");
		expect(down).toBeInstanceOf(HTMLButtonElement);
		expect(up).toBeInstanceOf(HTMLButtonElement);
		expect((down as HTMLButtonElement).tabIndex).toBe(-1);
		expect((up as HTMLButtonElement).tabIndex).toBe(-1);
		fireEvent.click(up as HTMLButtonElement);
		fireEvent.click(down as HTMLButtonElement);
		expect(changes).toEqual([3, 2]);
	});

	test("buttons disable at the bounds", () => {
		const screen = render(() => <NumberInput label="count" min={0} max={10} value={0} onChange={noop} />);
		const down = buttonOf(screen.container, "Decrease");
		const up = buttonOf(screen.container, "Increase");
		expect(down?.disabled).toBe(true);
		expect(up?.disabled).toBe(false);
	});

	test("disabled disables the field and both buttons", () => {
		const changes: Array<number | null> = [];
		const screen = render(() => (
			<NumberInput label="count" value={2} disabled onChange={(next) => changes.push(next)} />
		));
		expect(inputOf(screen.container).disabled).toBe(true);
		expect(buttonOf(screen.container, "Decrease")?.disabled).toBe(true);
		expect(buttonOf(screen.container, "Increase")?.disabled).toBe(true);
		fireEvent.click(buttonOf(screen.container, "Increase") as HTMLButtonElement);
		expect(changes).toEqual([]);
	});
});

function noop() {}
