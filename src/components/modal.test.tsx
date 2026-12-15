import { afterEach, describe, expect, test } from "bun:test";
import type { JSX } from "solid-js";
import { cleanup, fireEvent, render, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import {
	Modal,
	ModalBody,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	type ModalInitialFocus,
	type ModalPlacement,
} from "./modal";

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

function FooterHarness() {
	const [open, setOpen] = createSignal(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				open
			</button>
			<Modal open={open()} onClose={() => setOpen(false)}>
				<ModalHeader>
					<ModalTitle>Delete item?</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<p>This action cannot be undone.</p>
				</ModalBody>
				<ModalFooter>
					<button type="button" onClick={() => setOpen(false)}>
						cancel
					</button>
					<button type="button" onClick={() => setOpen(false)}>
						subscribe
					</button>
				</ModalFooter>
			</Modal>
		</>
	);
}

function HeaderHarness() {
	const [open, setOpen] = createSignal(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				open
			</button>
			<Modal open={open()} onClose={() => setOpen(false)}>
				<ModalHeader>
					<ModalTitle>Keyboard shortcuts</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<p>j — next item, k — previous item</p>
				</ModalBody>
			</Modal>
		</>
	);
}

function AutofocusHarness() {
	const [open, setOpen] = createSignal(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				open
			</button>
			<Modal open={open()} onClose={() => setOpen(false)}>
				<ModalHeader>
					<ModalTitle>Subscribe</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<input aria-label="feed name" />
					<input aria-label="feed url" autofocus />
				</ModalBody>
			</Modal>
		</>
	);
}

function InitialFocusHarness(props: { initialFocus: ModalInitialFocus }) {
	const [open, setOpen] = createSignal(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				open
			</button>
			<Modal open={open()} onClose={() => setOpen(false)} initialFocus={props.initialFocus}>
				<ModalHeader>
					<ModalTitle>Subscribe</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<input aria-label="feed name" />
					<input aria-label="feed url" />
				</ModalBody>
			</Modal>
		</>
	);
}

const openModal = (harness: () => JSX.Element) => {
	const rendered = render(harness);
	// The dialog is portalled to document.body, outside the render container.
	const screen = within(rendered.baseElement);
	const trigger = screen.getByRole("button", { name: "open" });
	trigger.focus();
	fireEvent.click(trigger);
	return { screen, base: rendered.baseElement, trigger };
};

const openDefault = () => openModal(() => <Harness />);

describe("Modal", () => {
	test("is labelled by its title and focuses the first focusable that isn't the close button", () => {
		const { screen, base } = openDefault();
		const dialog = screen.getByRole("dialog");
		const title = screen.getByText("Rename project");
		expect(dialog.getAttribute("aria-labelledby")).toBe(title.id);
		expect(title.id).not.toBe("");
		expect(document.activeElement).toBe(base.querySelector<HTMLInputElement>('input[aria-label="name"]'));
	});

	test("with only footer buttons, the first footer button gets focus", () => {
		const { screen } = openModal(() => <FooterHarness />);
		expect(document.activeElement).toBe(screen.getByRole("button", { name: "cancel" }));
	});

	test("with no focusable besides the close button, the dialog gets focus", () => {
		const { screen } = openModal(() => <HeaderHarness />);
		expect(document.activeElement).toBe(screen.getByRole("dialog"));
	});

	test("an [autofocus] element beats an earlier focusable", () => {
		const { base } = openModal(() => <AutofocusHarness />);
		expect(document.activeElement).toBe(base.querySelector<HTMLInputElement>('input[aria-label="feed url"]'));
	});

	test('initialFocus="dialog" focuses the dialog', () => {
		const { screen } = openModal(() => <InitialFocusHarness initialFocus="dialog" />);
		const dialog = screen.getByRole("dialog");
		expect(document.activeElement).toBe(dialog);
		expect(dialog.hasAttribute("tabindex")).toBe(true);
	});

	test("an initialFocus getter's element wins", () => {
		const { base } = openModal(() => (
			<InitialFocusHarness
				initialFocus={() => document.querySelector<HTMLInputElement>('input[aria-label="feed url"]')}
			/>
		));
		expect(document.activeElement).toBe(base.querySelector<HTMLInputElement>('input[aria-label="feed url"]'));
	});

	test("an initialFocus getter returning null falls through to the default order", () => {
		const { base } = openModal(() => <InitialFocusHarness initialFocus={() => null} />);
		expect(document.activeElement).toBe(base.querySelector<HTMLInputElement>('input[aria-label="feed name"]'));
	});

	test("Shift+Tab from the dialog goes to the last focusable, never outside", () => {
		const { screen } = openModal(() => <FooterHarness />);
		const dialog = screen.getByRole("dialog");
		dialog.focus();
		fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
		expect(dialog.contains(document.activeElement)).toBe(true);
		expect(document.activeElement).toBe(screen.getByRole("button", { name: "subscribe" }));
	});

	test("Tab from the dialog goes to the first focusable", () => {
		const { screen } = openModal(() => <FooterHarness />);
		const dialog = screen.getByRole("dialog");
		dialog.focus();
		fireEvent.keyDown(document, { key: "Tab" });
		expect(dialog.contains(document.activeElement)).toBe(true);
		expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
	});

	test.each([undefined, "sheet", "full", "start", "end"] as const)(
		"Tab and Shift+Tab cycle inside the open dialog (%s)",
		(modal_placement) => {
			const { screen } = openModal(() => <Harness placement={modal_placement} />);
			const close = screen.getByRole("button", { name: "Close" });
			const save = screen.getByRole("button", { name: "save" });

			save.focus();
			fireEvent.keyDown(document, { key: "Tab" });
			expect(document.activeElement).toBe(close);

			fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
			expect(document.activeElement).toBe(save);
		},
	);

	test("Tab pulls focus back in when it has escaped the dialog", () => {
		const { screen, trigger } = openDefault();
		trigger.focus();
		fireEvent.keyDown(document, { key: "Tab" });
		expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
	});

	test("focus returns to the trigger on close", () => {
		const { screen, trigger } = openDefault();
		fireEvent.click(screen.getByRole("button", { name: "save" }));
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(document.activeElement).toBe(trigger);
	});

	test("Escape closes and restores focus", () => {
		const { screen, trigger } = openDefault();
		fireEvent.keyDown(document, { key: "Escape" });
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(document.activeElement).toBe(trigger);
	});
});

describe("Modal placement", () => {
	test('default is "center" on the overlay', () => {
		const { base } = openDefault();
		const overlay = base.querySelector<HTMLElement>(".overlay");
		expect(overlay?.getAttribute("data-placement")).toBe("center");
		expect(base.querySelector<HTMLElement>(".modal-sheet")).toBeNull();
		expect(base.querySelector<HTMLElement>(".modal-full")).toBeNull();
	});

	test('placement="sheet" marks the overlay and dialog, and never reaches the dialog as an attribute', () => {
		const { screen, base } = openModal(() => <Harness placement="sheet" />);
		const overlay = base.querySelector<HTMLElement>(".overlay");
		const dialog = screen.getByRole("dialog");
		expect(overlay?.getAttribute("data-placement")).toBe("sheet");
		expect(dialog.classList.contains("modal-sheet")).toBe(true);
		expect(dialog.hasAttribute("placement")).toBe(false);
	});

	test('placement="full" marks the overlay and dialog', () => {
		const { screen, base } = openModal(() => <Harness placement="full" />);
		const overlay = base.querySelector<HTMLElement>(".overlay");
		const dialog = screen.getByRole("dialog");
		expect(overlay?.getAttribute("data-placement")).toBe("full");
		expect(dialog.classList.contains("modal-full")).toBe(true);
		expect(dialog.hasAttribute("placement")).toBe(false);
	});
});

describe("Modal side sheets", () => {
	test.each(["start", "end"] as const)(
		'placement="%s" marks the overlay and shares the modal-side class',
		(side_placement) => {
			const { screen, base } = openModal(() => <Harness placement={side_placement} />);
			const overlay = base.querySelector<HTMLElement>(".overlay");
			const dialog = screen.getByRole("dialog");
			expect(overlay?.getAttribute("data-placement")).toBe(side_placement);
			expect(dialog.classList.contains("modal-side")).toBe(true);
			expect(dialog.classList.contains("modal-sheet")).toBe(false);
			expect(dialog.hasAttribute("placement")).toBe(false);
		},
	);
});

function ScrimHarness(props: { dismissOnScrim?: boolean }) {
	const [open, setOpen] = createSignal(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				open
			</button>
			<Modal open={open()} onClose={() => setOpen(false)} dismissOnScrim={props.dismissOnScrim}>
				<ModalHeader>
					<ModalTitle>Confirm</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<button type="button" onClick={() => setOpen(false)}>
						close
					</button>
				</ModalBody>
			</Modal>
		</>
	);
}

describe("Modal scrim", () => {
	test("a scrim click closes the modal", () => {
		const { screen, base } = openModal(() => <ScrimHarness />);
		const overlay = base.querySelector<HTMLElement>(".overlay");
		fireEvent.click(overlay as HTMLElement);
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	test("dismissOnScrim={false} keeps the modal open on a scrim click", () => {
		const { screen, base } = openModal(() => <ScrimHarness dismissOnScrim={false} />);
		const overlay = base.querySelector<HTMLElement>(".overlay");
		fireEvent.click(overlay as HTMLElement);
		expect(screen.queryByRole("dialog")).not.toBeNull();
		expect(screen.getByRole("button", { name: "close" })).not.toBeNull();
	});
});
