import { type JSX, Show, createSignal, splitProps } from "solid-js";
import type { AnchorTarget } from "./anchor";
import { createMenu, MenuContext } from "./dropdown";
import { useElementListener } from "./overlay";
import { slot } from "./slot";

export type ContextMenuProps = {
	/** The menu element, e.g. `menu={<DropdownMenu align="start"><DropdownItem … /></DropdownMenu>}`. */
	menu: JSX.Element;
	/** The target region: right-click it, or press Shift+F10 / the ContextMenu key on it, to open. */
	children: JSX.Element;
	/** Leave the target's native context menu alone (default false). */
	disabled?: boolean;
};

type MenuAnchorState = { target: AnchorTarget; restore: HTMLElement | undefined };

/** A zero-size rect at the pointer: the virtual AnchorTarget a right-click opens at. */
const pointerTarget = (x: number, y: number): AnchorTarget => ({
	getBoundingClientRect: () => new DOMRect(x, y, 0, 0),
});

/** The element to return focus to when a menu opened right now closes (never the body). */
const focusedElement = (): HTMLElement | undefined => {
	const el = document.activeElement;
	return el instanceof HTMLElement && el !== document.body ? el : undefined;
};

/**
 * A context menu over an arbitrary target region, built on Dropdown's menu core (`createMenu`).
 * Right-click opens at a virtual anchor at the pointer; Shift+F10 or the ContextMenu key opens
 * anchored to the focused element. The menu element itself is a `DropdownMenu` — rendered in the
 * top layer only while open, so the `menu` slot is read through `slot()`. Focus starts on the
 * first enabled item and returns to the element the menu was opened from.
 */
export function ContextMenu(props: ContextMenuProps) {
	const [local] = splitProps(props, ["menu", "children", "disabled"]);
	const [anchorState, setAnchorState] = createSignal<MenuAnchorState>();
	let wrapper_ref: HTMLDivElement | undefined;

	const menu = createMenu({
		idPrefix: "context-menu",
		target: () => anchorState()?.target,
		wrapper: () => wrapper_ref,
		focusRestore: () => anchorState()?.restore,
		avoidCollisions: () => true,
	});

	// The menu element lives inside the wrapper, so the shared outside-click and Escape-hold rules
	// apply unchanged; the anchor state decides where it appears, not the DOM position.
	// anchorState is reactive: writing it re-runs the anchor effect while open, so re-anchoring
	// (right-clicking again) moves the menu without closing it.
	const openAt = (state: MenuAnchorState) => {
		setAnchorState(state);
		menu.openWith("first");
	};

	const handleContextMenu = (e: MouseEvent) => {
		if (local.disabled) return;
		// Right-click inside the open menu: keep it where it is, suppress the native one.
		if (e.target instanceof Node && menu.menuEl()?.contains(e.target)) {
			e.preventDefault();
			return;
		}
		e.preventDefault();
		openAt({ target: pointerTarget(e.clientX, e.clientY), restore: focusedElement() });
	};

	const handleRegionKeyDown = (e: KeyboardEvent) => {
		if (local.disabled || menu.open()) return;
		if (e.key !== "ContextMenu" && !(e.shiftKey && e.key === "F10")) return;
		e.preventDefault();
		const target = e.target instanceof HTMLElement ? e.target : wrapper_ref;
		if (target) openAt({ target, restore: target });
	};

	useElementListener(() => wrapper_ref, "contextmenu", handleContextMenu);
	useElementListener(() => wrapper_ref, "keydown", handleRegionKeyDown);

	return (
		<MenuContext.Provider value={menu}>
			<div ref={(el) => (wrapper_ref = el)} class="context-menu">
				{local.children}
				<MenuSlot open={menu.open} menu={local.menu} />
			</div>
		</MenuContext.Provider>
	);
}

type MenuSlotProps = { open: () => boolean; menu: JSX.Element };

/**
 * Renders the menu slot while open. It lives under `MenuContext.Provider` on purpose: `slot()`
 * resolves JSX under its creation owner, and a slot created in ContextMenu's own body would sit
 * OUTSIDE the provider, so DropdownMenu's `useContext` would see nothing.
 */
function MenuSlot(slot_props: MenuSlotProps) {
	const menuSlot = slot(() => slot_props.menu);
	return <Show when={slot_props.open()}>{menuSlot()}</Show>;
}
