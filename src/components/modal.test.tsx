import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { Modal, ModalBody, ModalFooter, ModalHeader, ModalTitle, type ModalPlacement } from "./modal";

afterEach(cleanup);

function Harness(props: { placement?: ModalPlacement }) {
	const [open, setOpen] = createSignal(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				open
			</button>
			<Modal open={open()} onClose={() => setOpen(false)} placement={props.placement}>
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

const openModal = (placement?: ModalPlacement) => {
	const rendered = render(() => <Harness placement={placement} />);
	// The dialog is portalled to document.body, outside the render container.
	const screen = within(rendered.baseElement);
	const trigger = screen.getByRole("button", { name: "open" });
	trigger.focus();
	fireEvent.click(trigger);
	return { screen, base: rendered.baseElement, trigger };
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

	test.each([undefined, "sheet"] as const)("Tab and Shift+Tab cycle inside the open dialog (%s)", (modal_placement) => {
		const { screen } = openModal(modal_placement);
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

describe("Modal placement", () => {
	test('default is "center" on the overlay', () => {
		const { base } = openModal();
		const overlay = base.querySelector<HTMLElement>(".overlay");
		expect(overlay?.getAttribute("data-placement")).toBe("center");
		expect(base.querySelector<HTMLElement>(".modal-sheet")).toBeNull();
	});

	test('placement="sheet" marks the overlay and dialog, and never reaches the dialog as an attribute', () => {
		const { screen, base } = openModal("sheet");
		const overlay = base.querySelector<HTMLElement>(".overlay");
		const dialog = screen.getByRole("dialog");
		expect(overlay?.getAttribute("data-placement")).toBe("sheet");
		expect(dialog.classList.contains("modal-sheet")).toBe(true);
		expect(dialog.hasAttribute("placement")).toBe(false);
	});
});
