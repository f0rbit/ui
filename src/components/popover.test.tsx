import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { Popover } from "./popover";

afterEach(cleanup);

const panelOf = (screen: ReturnType<typeof render>) => within(screen.baseElement).queryByRole("dialog");

/** A selection-driven panel: opened by state, while focus sits on something else. */
const selectionDriven = () => {
	const [open, setOpen] = createSignal(false);
	const screen = render(() => (
		<div>
			<button
				onClick={() => {
					setOpen(true);
				}}
			>
				node
			</button>
			<Popover
				label="node details"
				focusOnOpen={false}
				open={open()}
				onOpenChange={setOpen}
				trigger={(p) => <button {...p}>details</button>}
			>
				<button>edit</button>
			</Popover>
			<button>after</button>
		</div>
	));
	const node = screen.getByRole("button", { name: "node" });
	node.focus();
	fireEvent.click(node);
	return { screen, node, open };
};

describe("Popover", () => {
	test("by default focus moves into the panel, and Escape returns it to the trigger", () => {
		const screen = render(() => (
			<Popover label="details" trigger={(p) => <button {...p}>open</button>}>
				<button>inside</button>
			</Popover>
		));
		const trigger = screen.getByRole("button", { name: "open" });
		fireEvent.click(trigger);
		expect(document.activeElement).toBe(screen.getByRole("button", { name: "inside" }));

		fireEvent.keyDown(document, { key: "Escape" });
		expect(panelOf(screen)).toBeNull();
		expect(document.activeElement).toBe(trigger);
	});

	describe("focusOnOpen={false}", () => {
		test("opens without moving focus", () => {
			const { screen, node } = selectionDriven();
			expect(panelOf(screen)).not.toBeNull();
			expect(document.activeElement).toBe(node);
		});

		test("Escape still closes it, and leaves focus where it was", () => {
			const { screen, node, open } = selectionDriven();
			fireEvent.keyDown(document, { key: "Escape" });
			expect(open()).toBe(false);
			expect(panelOf(screen)).toBeNull();
			expect(document.activeElement).toBe(node);
		});

		test("an outside click still closes it", () => {
			const { screen, open } = selectionDriven();
			fireEvent.pointerDown(screen.getByRole("button", { name: "after" }));
			expect(open()).toBe(false);
		});

		test("focus is never trapped: the panel's controls are reachable and focus can leave", () => {
			const { screen } = selectionDriven();
			const edit = screen.getByRole("button", { name: "edit" });
			expect(edit.getAttribute("tabindex")).toBeNull();
			edit.focus();
			expect(document.activeElement).toBe(edit);
			// No keydown handler swallows Tab: the event is not cancelled, so the browser moves on.
			const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
			edit.dispatchEvent(tab);
			expect(tab.defaultPrevented).toBe(false);
			const after = screen.getByRole("button", { name: "after" });
			after.focus();
			expect(document.activeElement).toBe(after);
			expect(panelOf(screen)).not.toBeNull();
		});

		test("Escape from inside the panel returns focus to the trigger", () => {
			const { screen } = selectionDriven();
			screen.getByRole("button", { name: "edit" }).focus();
			fireEvent.keyDown(document, { key: "Escape" });
			expect(document.activeElement).toBe(screen.getByRole("button", { name: "details" }));
		});
	});
});
