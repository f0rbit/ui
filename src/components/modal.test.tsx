import { afterEach, describe, expect, test } from "bun:test";
import type { JSX } from "@solidjs/web";
import { cleanup, fireEvent, flush, render, within } from "../../test/solid";
import { Show, createSignal } from "solid-js";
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

type Flags = { outer: boolean; inner: boolean; outerMounted?: boolean; innerMounted?: boolean };

/** Two sibling Modals driven from the test body, so either one can close or unmount first. */
const renderStack = () => {
	const [flags, setFlags] = createSignal<Flags>({ outer: false, inner: false }, { ownedWrite: true });
	const set = (next: Partial<Flags>) => {
		setFlags((current) => ({ ...current, ...next }));
		flush();
	};
	const rendered = render(() => (
		<>
			<button type="button">page</button>
			<Show when={flags().outerMounted !== false}>
				<Modal
					open={flags().outer}
					onClose={() => {
						set({ outer: false });
					}}
					aria-label="outer"
				>
					<button type="button">outer first</button>
					<button type="button">outer last</button>
				</Modal>
			</Show>
			<Show when={flags().innerMounted !== false}>
				<Modal
					open={flags().inner}
					onClose={() => {
						set({ inner: false });
					}}
					aria-label="inner"
				>
					<button type="button">inner first</button>
					<button type="button">inner last</button>
				</Modal>
			</Show>
		</>
	));
	const screen = within(rendered.baseElement);
	const button = (name: string) => screen.getByRole("button", { name });
	const dialogs = () => screen.queryAllByRole("dialog").map((el) => el.getAttribute("aria-label"));
	const openBoth = () => {
		button("page").focus();
		set({ outer: true });
		button("outer last").focus();
		set({ inner: true });
	};
	return { set, button, dialogs, openBoth };
};

const press = (key: string, shift = false) => fireEvent.keyDown(document, { key, shiftKey: shift });

/** Tab wraps at both edges of the named dialog's two buttons. */
const expectTrap = (stack: ReturnType<typeof renderStack>, name: "outer" | "inner") => {
	const first = stack.button(`${name} first`);
	const last = stack.button(`${name} last`);
	// Mid-dialog Tab is left to the browser: no trap may prevent it or move focus.
	first.focus();
	expect(press("Tab")).toBe(true);
	expect(document.activeElement === first).toBe(true);
	last.focus();
	press("Tab");
	expect(document.activeElement === first).toBe(true);
	press("Tab", true);
	expect(document.activeElement === last).toBe(true);
};

describe("stacked Modals", () => {
	test("Escape closes only the inner one, and a second Escape closes the outer", () => {
		const stack = renderStack();
		stack.openBoth();
		press("Escape");
		expect(stack.dialogs()).toEqual(["outer"]);
		expect(document.activeElement === stack.button("outer last")).toBe(true);
		press("Escape");
		expect(stack.dialogs()).toEqual([]);
		expect(document.activeElement === stack.button("page")).toBe(true);
	});

	test("Tab and Shift+Tab cycle within the inner one", () => {
		const stack = renderStack();
		stack.openBoth();
		expectTrap(stack, "inner");
	});

	test("after the inner one closes, the outer one traps Tab and handles Escape again", () => {
		const stack = renderStack();
		stack.openBoth();
		stack.set({ inner: false });
		expectTrap(stack, "outer");
		press("Escape");
		expect(stack.dialogs()).toEqual([]);
	});

	test("a Modal nested in another, both open at mount, is the top one", () => {
		const closed: Array<string> = [];
		render(() => (
			<Modal open onClose={() => closed.push("outer")}>
				<Modal open onClose={() => closed.push("inner")}>
					<p>inner</p>
				</Modal>
			</Modal>
		));
		press("Escape");
		expect(closed).toEqual(["inner"]);
	});

	test("the outer one closing first leaves focus in the inner one, which then returns it to the page", () => {
		const stack = renderStack();
		stack.openBoth();
		stack.set({ outer: false });
		expect(document.activeElement === stack.button("inner first")).toBe(true);
		expectTrap(stack, "inner");
		press("Escape");
		expect(stack.dialogs()).toEqual([]);
		expect(document.activeElement === stack.button("page")).toBe(true);
	});

	test.each([
		["outerMounted", "innerMounted"],
		["innerMounted", "outerMounted"],
	] as const)("unmounting %s then %s leaves no stale entry", (first, second) => {
		const stack = renderStack();
		stack.openBoth();
		stack.set({ [first]: false });
		stack.set({ [second]: false });
		expect(stack.dialogs()).toEqual([]);

		stack.set({ outer: false, inner: false, [first]: true, [second]: true });
		stack.set({ outer: true });
		expectTrap(stack, "outer");
		press("Escape");
		expect(stack.dialogs()).toEqual([]);
	});
});
