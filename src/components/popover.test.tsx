import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { Modal, ModalBody } from "./modal";
import { Popover } from "./popover";
import { Dropdown, DropdownItem, DropdownMenu } from "./dropdown";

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

	describe("fallback (no Popover API)", () => {
		test("an open panel has no popover attribute and keeps its placement class", () => {
			const screen = render(() => (
				<Popover label="details" placement="bottom-end" trigger={(p) => <button {...p}>open</button>}>
					<button>inside</button>
				</Popover>
			));
			fireEvent.click(screen.getByRole("button", { name: "open" }));
			const panel = panelOf(screen);
			expect(panel).not.toBeNull();
			expect(panel?.getAttribute("popover")).toBeNull();
			expect(panel?.classList.contains("popover-bottom-end")).toBe(true);
		});

		test("avoidCollisions={false} renders", () => {
			const screen = render(() => (
				<Popover label="details" avoidCollisions={false} trigger={(p) => <button {...p}>open</button>}>
					<button>inside</button>
				</Popover>
			));
			fireEvent.click(screen.getByRole("button", { name: "open" }));
			expect(panelOf(screen)).not.toBeNull();
		});
	});

	describe("Escape next to a Modal", () => {
		test("a Popover inside an open Modal: the first Escape closes only the Popover, the second the Modal", () => {
			const [modalOpen, setModalOpen] = createSignal(false);
			const screen = render(() => (
				<>
					<button type="button" onClick={() => setModalOpen(true)}>
						open modal
					</button>
					<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
						<ModalBody>
							<Popover label="inner" trigger={(p) => <button {...p}>open popover</button>}>
								<button>inner action</button>
							</Popover>
						</ModalBody>
					</Modal>
				</>
			));
			const base = within(screen.baseElement);
			fireEvent.click(base.getByRole("button", { name: "open modal" }));
			fireEvent.click(base.getByRole("button", { name: "open popover" }));
			expect(base.queryByRole("dialog", { name: "inner" })).not.toBeNull();

			fireEvent.keyDown(base.getByRole("button", { name: "inner action" }), { key: "Escape" });
			expect(base.queryByRole("dialog", { name: "inner" })).toBeNull();
			expect(document.querySelector("dialog")).not.toBeNull();

			fireEvent.keyDown(document, { key: "Escape" });
			expect(document.querySelector("dialog")).toBeNull();
		});

		test("a Dropdown inside the Popover panel: Escape closes the menu and the Popover stays open", () => {
			const screen = render(() => (
				<Popover label="holder" trigger={(p) => <button {...p}>open popover</button>}>
					<Dropdown trigger={(p) => <button {...p}>row actions</button>}>
						<DropdownMenu>
							<DropdownItem>rename</DropdownItem>
						</DropdownMenu>
					</Dropdown>
				</Popover>
			));
			const base = within(screen.baseElement);
			fireEvent.click(base.getByRole("button", { name: "open popover" }));
			fireEvent.click(base.getByRole("button", { name: "row actions" }));
			expect(base.queryByRole("menu")).not.toBeNull();

			fireEvent.keyDown(base.getByRole("menuitem", { name: "rename" }), { key: "Escape" });
			expect(base.queryByRole("menu")).toBeNull();
			expect(base.queryByRole("dialog", { name: "holder" })).not.toBeNull();
		});
	});
});
