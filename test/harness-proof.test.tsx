import { expect, test } from "bun:test";
import { createSignal, onSettled } from "solid-js";
import { createRoot, fireEvent, flush, render, screen } from "./solid";

function Counter() {
	const [count, setCount] = createSignal(0);
	return (
		<button class="counter" onClick={() => setCount(count() + 1)}>
			{count()}
		</button>
	);
}

function Deferred() {
	const [label, setLabel] = createSignal("start");
	return (
		<button
			onClick={() => {
				onSettled(() => {
					setLabel("settled");
				});
				setLabel("direct");
			}}
		>
			{label()}
		</button>
	);
}

function Zero() {
	const [count] = createSignal(0);
	return <span>{count()}</span>;
}

test("render queries work on a compiled Solid 2 component", () => {
	render(() => <Counter />);
	expect(screen.getByRole("button").textContent).toBe("0");
});

test("fireEvent flushes staged writes before returning", () => {
	render(() => <Counter />);
	fireEvent.click(screen.getByRole("button"));
	expect(screen.getByRole("button").textContent).toBe("1");
});

test("onSettled queued from a handler lands in the same fireEvent flush", () => {
	render(() => <Deferred />);
	const button = screen.getByRole("button");
	expect(button.textContent).toBe("start");
	fireEvent.click(button);
	expect(button.textContent).toBe("settled");
});

test("flush reveals staged writes inside createRoot", () => {
	createRoot((dispose) => {
		const [count, setCount] = createSignal(0, { ownedWrite: true });
		setCount(1);
		expect(count()).toBe(0);
		flush();
		expect(count()).toBe(1);
		dispose();
	});
});

test("zero initial text child renders (happy-dom textContent patch)", () => {
	render(() => <Zero />);
	expect(screen.getByText("0")).toBeDefined();
});
