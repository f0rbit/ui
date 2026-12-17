import { cleanup, flush, render } from "../../test/solid";
import { afterEach, describe, expect, test } from "bun:test";
import { createSignal } from "solid-js";
import { Checkbox } from "./checkbox";

afterEach(cleanup);

const inputOf = (container: HTMLElement) => {
	const el = container.querySelector("input");
	expect(el).toBeInstanceOf(HTMLInputElement);
	return el as HTMLInputElement;
};

describe("Checkbox", () => {
	test("indeterminate follows the prop as a DOM property", () => {
		const [indeterminate, setIndeterminate] = createSignal(true);
		const screen = render(() => <Checkbox label="all" indeterminate={indeterminate()} />);
		const el = inputOf(screen.container);
		expect(el.indeterminate).toBe(true);
		setIndeterminate(false);
		flush();
		expect(el.indeterminate).toBe(false);
	});
});
