import { cleanup, fireEvent, flush, render } from "../../test/solid";
import { afterEach, describe, expect, test } from "bun:test";
import { For, createSignal } from "solid-js";
import { Input, Select, Textarea } from "./input";

afterEach(cleanup);

const textareaOf = (container: HTMLElement) => {
	const el = container.querySelector("textarea");
	expect(el).toBeInstanceOf(HTMLTextAreaElement);
	return el as HTMLTextAreaElement;
};
const selectOf = (container: HTMLElement) => {
	const el = container.querySelector("select");
	expect(el).toBeInstanceOf(HTMLSelectElement);
	return el as HTMLSelectElement;
};

describe("Textarea", () => {
	test("shows the bound value and follows changes", () => {
		const [value, setValue] = createSignal("first");
		const screen = render(() => <Textarea value={value()} />);
		const el = textareaOf(screen.container);
		expect(el.value).toBe("first");
		setValue("second");
		flush();
		expect(el.value).toBe("second");
	});

	test("controlled: onInput feeds the value back", () => {
		const [value, setValue] = createSignal("");
		const screen = render(() => (
			<Textarea
				value={value()}
				onInput={(e) => {
					setValue(e.currentTarget.value.toUpperCase());
				}}
			/>
		));
		const el = textareaOf(screen.container);
		el.value = "abc";
		fireEvent.input(el);
		expect(value()).toBe("ABC");
		expect(el.value).toBe("ABC");
	});

	test("uncontrolled: typed text is left alone", () => {
		const screen = render(() => <Textarea placeholder="notes" />);
		const el = textareaOf(screen.container);
		el.value = "typed";
		fireEvent.input(el);
		expect(el.value).toBe("typed");
	});
});

describe("Select", () => {
	test("selects the bound option and follows changes", () => {
		const [value, setValue] = createSignal("b");
		const screen = render(() => (
			<Select value={value()}>
				<option value="a">a</option>
				<option value="b">b</option>
				<option value="c">c</option>
			</Select>
		));
		const el = selectOf(screen.container);
		expect(el.value).toBe("b");
		setValue("c");
		flush();
		expect(el.value).toBe("c");
	});

	test("re-selects once options that arrive later include the value", async () => {
		const [options, setOptions] = createSignal<string[]>([]);
		const screen = render(() => (
			<Select value="y">
				<For each={options()}>{(option) => <option value={option}>{option}</option>}</For>
			</Select>
		));
		setOptions(["x", "y"]);
		flush();
		// The re-sync runs from a MutationObserver, so it lands a task after the DOM change.
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(selectOf(screen.container).value).toBe("y");
	});

	test("controlled: onChange receives the picked value", () => {
		const [value, setValue] = createSignal("a");
		const screen = render(() => (
			<Select
				value={value()}
				onChange={(e) => {
					setValue(e.currentTarget.value);
				}}
			>
				<option value="a">a</option>
				<option value="b">b</option>
			</Select>
		));
		const el = selectOf(screen.container);
		el.value = "b";
		fireEvent.change(el);
		expect(value()).toBe("b");
		expect(el.value).toBe("b");
	});

	test("multiple: an array value selects every matching option", () => {
		const screen = render(() => (
			<Select multiple value={["a", "c"]}>
				<option value="a">a</option>
				<option value="b">b</option>
				<option value="c">c</option>
			</Select>
		));
		const picked = [...selectOf(screen.container).options].filter((o) => o.selected).map((o) => o.value);
		expect(picked).toEqual(["a", "c"]);
	});
});

describe("Input", () => {
	test("shows the bound value and follows changes", () => {
		const [value, setValue] = createSignal("one");
		const screen = render(() => <Input value={value()} />);
		const el = screen.container.querySelector("input");
		expect(el?.value).toBe("one");
		setValue("two");
		flush();
		expect(el?.value).toBe("two");
	});
});
