import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render, within } from "@solidjs/testing-library";
import { createComponent, createSignal } from "solid-js";
import { ContextMenu, type ContextMenuProps } from "./context-menu";
import { DropdownDivider, DropdownItem, DropdownMenu } from "./dropdown";
import { Modal, ModalBody } from "./modal";

afterEach(cleanup);

const menuOf = (screen: ReturnType<typeof render>) => within(screen.baseElement).queryByRole("menu");

const itemOf = (screen: ReturnType<typeof render>, name: string) =>
	within(screen.baseElement).getByRole("menuitem", { name });

/** A cancelable contextmenu event, dispatched like a real right-click at (x, y). */
const rightClick = (target: Element, x = 16, y = 24) => {
	const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y });
	fireEvent(target, event);
	return event;
};

/** A region with a focused button inside; the menu has one disabled item in the middle. */
const contextMenuRegion = (region_props?: Partial<ContextMenuProps>) => {
	const clicked: string[] = [];
	const screen = render(() => (
		<ContextMenu
			menu={
				<DropdownMenu align="start">
					<DropdownItem onClick={() => clicked.push("cut")}>cut</DropdownItem>
					<DropdownDivider />
					<DropdownItem disabled>paste</DropdownItem>
					<DropdownItem onClick={() => clicked.push("copy")}>copy</DropdownItem>
				</DropdownMenu>
			}
			{...region_props}
		>
			<div>
				<button type="button">target region</button>
			</div>
		</ContextMenu>
	));
	return { screen, clicked, target: screen.getByRole("button", { name: "target region" }) };
};

/** A ContextMenu inside an open Modal: the Escape-stop contract with Modal. */
const modalContextMenu = () => {
	const [modalOpen, setModalOpen] = createSignal(false);
	const screen = render(() => (
		<>
			<button type="button" onClick={() => setModalOpen(true)}>
				open modal
			</button>
			<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
				<ModalBody>
					<ContextMenu
						menu={
							<DropdownMenu align="start">
								<DropdownItem>rename</DropdownItem>
								<DropdownItem>duplicate</DropdownItem>
							</DropdownMenu>
						}
					>
						<div>right-click this region</div>
					</ContextMenu>
				</ModalBody>
			</Modal>
		</>
	));
	return { base: within(screen.baseElement) };
};

describe("ContextMenu", () => {
	test("contextmenu opens at the pointer, prevents the native menu and focuses the first enabled item", () => {
		const { screen, target } = contextMenuRegion();
		const event = rightClick(target);
		const menu = menuOf(screen);
		expect(event.defaultPrevented).toBe(true);
		expect(menu).not.toBeNull();
		expect(document.activeElement).toBe(itemOf(screen, "cut"));
	});

	test("Shift+F10 opens anchored to the focused target", () => {
		const { screen, target } = contextMenuRegion();
		target.focus();
		fireEvent.keyDown(target, { key: "F10", shiftKey: true });
		expect(menuOf(screen)).not.toBeNull();
		expect(document.activeElement).toBe(itemOf(screen, "cut"));

		fireEvent.keyDown(itemOf(screen, "cut"), { key: "Escape" });
		expect(menuOf(screen)).toBeNull();

		fireEvent.keyDown(target, { key: "ContextMenu" });
		expect(menuOf(screen)).not.toBeNull();
	});

	test("plain F10 without Shift does not open", () => {
		const { screen, target } = contextMenuRegion();
		fireEvent.keyDown(target, { key: "F10" });
		expect(menuOf(screen)).toBeNull();
	});

	test("the roving set skips the disabled item and wraps", () => {
		const { screen, target } = contextMenuRegion();
		rightClick(target);
		fireEvent.keyDown(itemOf(screen, "cut"), { key: "ArrowDown" });
		expect(document.activeElement).toBe(itemOf(screen, "copy"));
		fireEvent.keyDown(itemOf(screen, "copy"), { key: "ArrowDown" });
		expect(document.activeElement).toBe(itemOf(screen, "cut"));
	});

	test("item activation runs onClick, closes and restores focus to the target", () => {
		const { screen, clicked, target } = contextMenuRegion();
		target.focus();
		rightClick(target);
		fireEvent.click(itemOf(screen, "cut"));

		expect(clicked).toEqual(["cut"]);
		expect(menuOf(screen)).toBeNull();
		expect(document.activeElement).toBe(target);
	});

	test("Escape closes, refocuses the target and does not reach the document", () => {
		const { screen, target } = contextMenuRegion();
		target.focus();
		rightClick(target);
		const seen: string[] = [];
		document.addEventListener("keydown", (e) => seen.push(e.key));
		fireEvent.keyDown(target, { key: "Escape" });

		expect(menuOf(screen)).toBeNull();
		expect(document.activeElement).toBe(target);
		expect(seen).toEqual([]);
	});

	test("right-clicking again while open re-anchors without unmounting the menu", () => {
		const { screen, target } = contextMenuRegion();
		rightClick(target);
		const first = menuOf(screen);
		rightClick(target, 40, 60);

		const second = menuOf(screen);
		expect(second === first).toBe(true);
		expect(document.activeElement).toBe(itemOf(screen, "cut"));
	});

	test("disabled leaves the native menu through", () => {
		const { screen, target } = contextMenuRegion({ disabled: true });
		const event = rightClick(target);
		expect(event.defaultPrevented).toBe(false);
		expect(menuOf(screen)).toBeNull();

		fireEvent.keyDown(target, { key: "F10", shiftKey: true });
		expect(menuOf(screen)).toBeNull();
	});

	test("the menu slot renders only while open and is read exactly once", () => {
		let menu_reads = 0;
		let children_reads = 0;
		const menuProps = {
			get menu() {
				menu_reads += 1;
				return (
					<DropdownMenu>
						<DropdownItem>cut</DropdownItem>
					</DropdownMenu>
				);
			},
			get children() {
				children_reads += 1;
				return <div>region</div>;
			},
		} satisfies ContextMenuProps;
		const screen = render(() => createComponent(ContextMenu, menuProps));
		const region = screen.getByText("region");
		expect(menu_reads).toBe(0);

		rightClick(region);
		expect(menu_reads).toBe(1);
		expect(children_reads).toBe(1);
	});

	describe("Escape inside a Modal", () => {
		test("Escape on the region closes only the menu", () => {
			const { base } = modalContextMenu();
			fireEvent.click(base.getByRole("button", { name: "open modal" }));
			rightClick(base.getByText("right-click this region"));
			expect(base.queryByRole("menu")).not.toBeNull();

			fireEvent.keyDown(base.getByText("right-click this region"), { key: "Escape" });
			expect(base.queryByRole("menu")).toBeNull();
			expect(document.querySelector("dialog")).not.toBeNull();
		});

		test("Escape inside the menu closes only the menu, and the next Escape closes the Modal", () => {
			const { base } = modalContextMenu();
			fireEvent.click(base.getByRole("button", { name: "open modal" }));
			rightClick(base.getByText("right-click this region"));
			expect(base.queryByRole("menu")).not.toBeNull();

			fireEvent.keyDown(base.getByRole("menuitem", { name: "rename" }), { key: "Escape" });
			expect(base.queryByRole("menu")).toBeNull();
			expect(document.querySelector("dialog")).not.toBeNull();

			fireEvent.keyDown(document, { key: "Escape" });
			expect(document.querySelector("dialog")).toBeNull();
		});
	});
});
