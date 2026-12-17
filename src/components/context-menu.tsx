import { Show, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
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
	const [anchorState, setAnchorState] = createSignal<MenuAnchorState>();
	// Mirror of anchorState().target for the anchored-panel effect's APPLY: the apply is untracked,
	// so reading the anchorState signal there is a STRICT_READ_UNTRACKED diagnostic. Set before the
	// triggering writes, so the apply sees the fresh target.
	let anchor_target: AnchorTarget | undefined;
	let wrapper_ref: HTMLDivElement | undefined;

	const menu = createMenu({
		idPrefix: "context-menu",
		target: () => anchor_target,
		wrapper: () => wrapper_ref,
		focusRestore: () => anchorState()?.restore,
		// The effect's COMPUTE must track the anchor state: re-anchoring while open (right-clicking
		// again) moves the menu without an open/close flip. createMenu's `open` is its own signal, so
		// this is the one compute-tracked accessor ContextMenu owns. While open the anchor state is
		// always set, so this is true — the value avoidCollisions had before the port; while closed
		// the apply early-returns on !open and never reads it.
		avoidCollisions: () => Boolean(anchorState()),
	});

	// The menu element lives inside the wrapper, so the shared outside-click and Escape-hold rules
	// apply unchanged; the anchor state decides where it appears, not the DOM position.
	// anchorState is reactive: writing it re-runs the anchor effect while open, so re-anchoring
	// (right-clicking again) moves the menu without closing it.
	const openAt = (state: MenuAnchorState) => {
		anchor_target = state.target;
		setAnchorState(state);
		menu.openWith("first");
	};

	const handleContextMenu = (e: MouseEvent) => {
		if (props.disabled) return;
		// Right-click inside the open menu: keep it where it is, suppress the native one.
		if (e.target instanceof Node && menu.menuEl()?.contains(e.target)) {
			e.preventDefault();
			return;
		}
		e.preventDefault();
		openAt({ target: pointerTarget(e.clientX, e.clientY), restore: focusedElement() });
	};

	const handleRegionKeyDown = (e: KeyboardEvent) => {
		if (props.disabled || menu.open()) return;
		if (e.key !== "ContextMenu" && !(e.shiftKey && e.key === "F10")) return;
		e.preventDefault();
		const target = e.target instanceof HTMLElement ? e.target : wrapper_ref;
		if (target) openAt({ target, restore: target });
	};

	useElementListener(() => wrapper_ref, "contextmenu", handleContextMenu);
	useElementListener(() => wrapper_ref, "keydown", handleRegionKeyDown);

	return (
		<MenuContext value={menu}>
			<div ref={(el) => (wrapper_ref = el)} class="context-menu">
				{props.children}
				<MenuSlot open={menu.open} menu={props.menu} />
			</div>
		</MenuContext>
	);
}

type MenuSlotProps = { open: () => boolean; menu: JSX.Element };

/**
 * Renders the menu slot while open. It lives under `MenuContext` on purpose: `slot()` resolves
 * JSX under its creation owner, and a slot created in ContextMenu's own body would sit OUTSIDE
 * the provider, so DropdownMenu's `useContext` would see nothing.
 */
function MenuSlot(slot_props: MenuSlotProps) {
	const menuSlot = slot(() => slot_props.menu);
	return <Show when={slot_props.open()}>{menuSlot()}</Show>;
}
