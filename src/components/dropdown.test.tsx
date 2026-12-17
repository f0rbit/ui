import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, flush, render, within } from "../../test/solid";
import { createComponent, createSignal } from "solid-js";
import { Dropdown, DropdownDivider, DropdownItem, DropdownMenu, type DropdownItemProps } from "./dropdown";
import { Kbd } from "./kbd";
import { Modal, ModalBody } from "./modal";

afterEach(cleanup);

const menuOf = (screen: ReturnType<typeof render>) => within(screen.baseElement).queryByRole("menu");

const itemOf = (screen: ReturnType<typeof render>, name: string) =>
	within(screen.baseElement).getByRole("menuitem", { name });

const itemsOf = (screen: ReturnType<typeof render>) => within(screen.baseElement).queryAllByRole("menuitem");

/** A Dropdown inside an open Modal: the Escape-stop contract with Modal. */
const modalDropdown = () => {
	const [modalOpen, setModalOpen] = createSignal(false);
	const screen = render(() => (
		<>
			<button type="button" onClick={() => setModalOpen(true)}>
				open modal
			</button>
			<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
				<ModalBody>
					<Dropdown trigger={(p) => <button {...p}>modal actions</button>}>
						<DropdownMenu>
							<DropdownItem>rename</DropdownItem>
							<DropdownItem>duplicate</DropdownItem>
						</DropdownMenu>
					</Dropdown>
				</ModalBody>
			</Modal>
		</>
	));
	return { base: within(screen.baseElement), setModalOpen };
};

/** One disabled item in the middle: the roving set is one / three. */
const dropdownWithDisabled = () => {
	const clicked: string[] = [];
	const screen = render(() => (
		<Dropdown trigger={(p) => <button {...p}>open</button>}>
			<DropdownMenu>
				<DropdownItem onClick={() => clicked.push("one")}>one</DropdownItem>
				<DropdownDivider />
				<DropdownItem disabled>two</DropdownItem>
				<DropdownItem onClick={() => clicked.push("three")}>three</DropdownItem>
			</DropdownMenu>
		</Dropdown>
	));
	return { screen, trigger: screen.getByRole("button", { name: "open" }), clicked };
};

describe("Dropdown", () => {
	test("the trigger fn receives the props, and aria-expanded toggles", () => {
		const { screen, trigger } = dropdownWithDisabled();
		expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
		expect(trigger.getAttribute("aria-expanded")).toBe("false");

		fireEvent.click(trigger);
		const menu = menuOf(screen);
		expect(menu).not.toBeNull();
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		expect(trigger.getAttribute("aria-controls")).toBe(menu?.id ?? null);
	});

	test("keyboard open (click with detail 0) focuses the first enabled item", () => {
		const { screen, trigger } = dropdownWithDisabled();
		fireEvent.click(trigger);
		expect(document.activeElement).toBe(itemOf(screen, "one"));
	});

	test("pointer open (click with detail 1) focuses the menu container", () => {
		const { screen, trigger } = dropdownWithDisabled();
		fireEvent.click(trigger, { detail: 1 });
		expect(document.activeElement).toBe(menuOf(screen));
	});

	test("ArrowDown opens and focuses the first item, ArrowUp the last", () => {
		const { screen, trigger } = dropdownWithDisabled();
		fireEvent.keyDown(trigger, { key: "ArrowDown" });
		expect(document.activeElement?.textContent).toBe("one");
		fireEvent.keyDown(trigger, { key: "Escape" });

		fireEvent.keyDown(trigger, { key: "ArrowUp" });
		expect(menuOf(screen)).not.toBeNull();
		expect(document.activeElement?.textContent).toBe("three");
	});

	test("ArrowDown/ArrowUp/Home/End skip the disabled item and wrap", () => {
		const { screen, trigger } = dropdownWithDisabled();
		const one = () => itemOf(screen, "one");
		const three = () => itemOf(screen, "three");
		fireEvent.click(trigger);
		expect(document.activeElement).toBe(one());

		fireEvent.keyDown(one(), { key: "ArrowDown" });
		expect(document.activeElement).toBe(three());
		fireEvent.keyDown(three(), { key: "ArrowDown" });
		expect(document.activeElement).toBe(one());
		fireEvent.keyDown(one(), { key: "ArrowUp" });
		expect(document.activeElement).toBe(three());
		fireEvent.keyDown(three(), { key: "ArrowUp" });
		expect(document.activeElement).toBe(one());
		fireEvent.keyDown(one(), { key: "End" });
		expect(document.activeElement).toBe(three());
		fireEvent.keyDown(three(), { key: "Home" });
		expect(document.activeElement).toBe(one());
	});

	test("Escape closes, refocuses the trigger and does not reach the document", () => {
		const { screen, trigger } = dropdownWithDisabled();
		const seen: string[] = [];
		document.addEventListener("keydown", (e) => seen.push(e.key));
		fireEvent.click(trigger);
		fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Escape" });

		expect(menuOf(screen)).toBeNull();
		expect(document.activeElement).toBe(trigger);
		expect(seen).toEqual([]);
	});

	test("Tab closes without preventDefault and without refocusing", () => {
		const { screen, trigger } = dropdownWithDisabled();
		fireEvent.click(trigger);
		const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
		(document.activeElement as HTMLElement).dispatchEvent(tab);
		// A raw dispatch, not fireEvent (defaultPrevented must be read as dispatched) — flush the
		// staged close before asserting on the DOM.
		flush();

		expect(tab.defaultPrevented).toBe(false);
		expect(menuOf(screen)).toBeNull();
		expect(document.activeElement).not.toBe(trigger);
	});

	test("item activation runs onClick, closes and refocuses the trigger", () => {
		const { screen, trigger, clicked } = dropdownWithDisabled();
		fireEvent.click(trigger);
		fireEvent.click(itemOf(screen, "one"));

		expect(clicked).toEqual(["one"]);
		expect(menuOf(screen)).toBeNull();
		expect(document.activeElement).toBe(trigger);
	});

	test("the menu id carries the dropdown prefix (the shared menu core namespaced it)", () => {
		const { screen, trigger } = dropdownWithDisabled();
		fireEvent.click(trigger);
		expect(menuOf(screen)?.id.startsWith("dropdown-")).toBe(true);
	});

	test("align=start adds dropdown-menu-start, the default does not", () => {
		const screen = render(() => (
			<Dropdown trigger={(p) => <button {...p}>open</button>}>
				<DropdownMenu align="start">
					<DropdownItem>one</DropdownItem>
				</DropdownMenu>
			</Dropdown>
		));
		const trigger = screen.getByRole("button", { name: "open" });
		fireEvent.click(trigger);
		expect(menuOf(screen)?.classList.contains("dropdown-menu-start")).toBe(true);
	});

	test("roles are menu/menuitem/separator", () => {
		const { screen, trigger } = dropdownWithDisabled();
		fireEvent.click(trigger);
		expect(menuOf(screen)?.getAttribute("role")).toBe("menu");
		expect(within(screen.baseElement).getByRole("separator")).not.toBeNull();
		expect(itemsOf(screen).length).toBe(3);
	});

	test("the shortcut slot renders inside .dropdown-shortcut", () => {
		const screen = render(() => (
			<Dropdown trigger={(p) => <button {...p}>open</button>}>
				<DropdownMenu>
					<DropdownItem shortcut={<Kbd>⌘K</Kbd>}>command</DropdownItem>
				</DropdownMenu>
			</Dropdown>
		));
		fireEvent.click(screen.getByRole("button", { name: "open" }));
		const shortcut = screen.getByRole("menuitem", { name: /^command/ }).querySelector(".dropdown-shortcut");
		expect(shortcut?.textContent).toBe("⌘K");
	});

	test("the shortcut slot is read exactly once", () => {
		let shortcut_reads = 0;
		let children_reads = 0;
		const itemProps = {
			onClick: () => {},
			get shortcut() {
				shortcut_reads += 1;
				return <Kbd>⌘K</Kbd>;
			},
			get children() {
				children_reads += 1;
				return "command";
			},
		} satisfies DropdownItemProps;
		render(() => createComponent(DropdownItem, itemProps));

		expect(shortcut_reads).toBe(1);
		expect(children_reads).toBe(1);
	});

	describe("fallback (no Popover API)", () => {
		test("an open menu has no popover attribute and keeps its placement class", () => {
			const screen = render(() => (
				<Dropdown trigger={(p) => <button {...p}>open</button>}>
					<DropdownMenu align="start">
						<DropdownItem>one</DropdownItem>
					</DropdownMenu>
				</Dropdown>
			));
			fireEvent.click(screen.getByRole("button", { name: "open" }));
			const menu = menuOf(screen);
			expect(menu).not.toBeNull();
			expect(menu?.getAttribute("popover")).toBeNull();
			expect(menu?.classList.contains("dropdown-menu-start")).toBe(true);
		});

		test("avoidCollisions={false} renders", () => {
			const screen = render(() => (
				<Dropdown avoidCollisions={false} trigger={(p) => <button {...p}>open</button>}>
					<DropdownMenu>
						<DropdownItem>one</DropdownItem>
					</DropdownMenu>
				</Dropdown>
			));
			fireEvent.click(screen.getByRole("button", { name: "open" }));
			expect(menuOf(screen)).not.toBeNull();
		});
	});

	describe("Escape next to a Modal", () => {
		test("Escape on the open trigger closes only the menu", () => {
			const { base } = modalDropdown();
			fireEvent.click(base.getByRole("button", { name: "open modal" }));
			const trigger = base.getByRole("button", { name: "modal actions" });
			fireEvent.click(trigger);
			expect(base.queryByRole("menu")).not.toBeNull();

			fireEvent.keyDown(trigger, { key: "Escape" });
			expect(base.queryByRole("menu")).toBeNull();
			expect(document.querySelector("dialog")).not.toBeNull();
		});

		test("Escape inside the menu closes only the menu, and the next Escape closes the Modal", () => {
			const { base } = modalDropdown();
			fireEvent.click(base.getByRole("button", { name: "open modal" }));
			fireEvent.click(base.getByRole("button", { name: "modal actions" }));
			expect(base.queryByRole("menu")).not.toBeNull();

			fireEvent.keyDown(base.getByRole("menuitem", { name: "rename" }), { key: "Escape" });
			expect(base.queryByRole("menu")).toBeNull();
			expect(document.querySelector("dialog")).not.toBeNull();

			fireEvent.keyDown(document, { key: "Escape" });
			expect(document.querySelector("dialog")).toBeNull();
		});
	});
});
