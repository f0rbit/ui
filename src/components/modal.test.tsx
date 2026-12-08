import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { Modal, ModalBody, ModalFooter, ModalHeader, ModalTitle } from "./modal";

afterEach(cleanup);

function Harness() {
	const [open, setOpen] = createSignal(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				open
			</button>
			<Modal open={open()} onClose={() => setOpen(false)}>
				<ModalHeader>
					<ModalTitle>Rename project</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<input aria-label="name" />
				</ModalBody>
				<ModalFooter>
					<button type="button" onClick={() => setOpen(false)}>
						save
					</button>
				</ModalFooter>
			</Modal>
		</>
	);
}

const openModal = () => {
	const rendered = render(() => <Harness />);
	// The dialog is portalled to document.body, outside the render container.
	const screen = within(rendered.baseElement);
	const trigger = screen.getByRole("button", { name: "open" });
	trigger.focus();
	fireEvent.click(trigger);
	return { screen, trigger };
};

describe("Modal", () => {
	test("is labelled by its title and focuses the first focusable element", () => {
		const { screen } = openModal();
		const dialog = screen.getByRole("dialog");
		const title = screen.getByText("Rename project");
		expect(dialog.getAttribute("aria-labelledby")).toBe(title.id);
		expect(title.id).not.toBe("");
		expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
	});

	test("Tab and Shift+Tab cycle inside the open dialog", () => {
		const { screen } = openModal();
		const close = screen.getByRole("button", { name: "Close" });
		const save = screen.getByRole("button", { name: "save" });

		save.focus();
		fireEvent.keyDown(document, { key: "Tab" });
		expect(document.activeElement).toBe(close);

		fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
		expect(document.activeElement).toBe(save);
	});

	test("Tab pulls focus back in when it has escaped the dialog", () => {
		const { screen, trigger } = openModal();
		trigger.focus();
		fireEvent.keyDown(document, { key: "Tab" });
		expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
	});

	test("focus returns to the trigger on close", () => {
		const { screen, trigger } = openModal();
		fireEvent.click(screen.getByRole("button", { name: "save" }));
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(document.activeElement).toBe(trigger);
	});

	test("Escape closes and restores focus", () => {
		const { screen, trigger } = openModal();
		fireEvent.keyDown(document, { key: "Escape" });
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(document.activeElement).toBe(trigger);
	});
});
