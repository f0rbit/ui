import { Show, createContext, createSignal, createUniqueId, omit, useContext } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ariaBool } from "./aria";
import type { AnchorTarget } from "./anchor";
import { focusByKey } from "./focus";
import { slot } from "./slot";
import { useAnchoredPanel, useDocumentListener, useElementListener } from "./overlay";

export type DropdownMenuAlign = "start" | "end";

/** Spread onto the trigger element, e.g. `trigger={(p) => <Button variant="secondary" {...p}>actions</Button>}`. */
export type DropdownTriggerProps = {
	ref: (el: HTMLElement) => void;
	onClick: (e: MouseEvent) => void;
	onKeyDown: (e: KeyboardEvent) => void;
	"aria-haspopup": "menu";
	"aria-expanded": "true" | "false";
	"aria-controls": string;
};

export type DropdownProps = {
	trigger: (props: DropdownTriggerProps) => JSX.Element;
	children: JSX.Element;
	/**
	 * Flip to the other side and shift the menu when it would overflow the viewport (default true).
	 * Set false for exact preferred placement — the menu still escapes clipping via the top layer.
	 */
	avoidCollisions?: boolean;
};

export type DropdownMenuProps = {
	children: JSX.Element;
	/** Which edge of the trigger the menu aligns to (default "end", the trigger's right edge). */
	align?: DropdownMenuAlign;
};

export type DropdownItemProps = {
	onClick?: () => void;
	active?: boolean;
	/** Right-aligned shortcut hint, rendered in a .dropdown-shortcut span. */
	shortcut?: JSX.Element;
	children: JSX.Element;
} & JSX.ButtonHTMLAttributes<HTMLButtonElement>;

export type MenuContextValue = {
	open: () => boolean;
	close: (restore_focus: boolean) => void;
	menuId: string;
	registerMenu: (el: HTMLDivElement, align: DropdownMenuAlign) => void;
};

export type FocusMode = "first" | "last" | "menu";

export type MenuController = MenuContextValue & {
	/** Open with a focus mode: which part of the menu takes focus once it is anchored. */
	openWith: (mode: FocusMode) => void;
	/** Focus the first or last enabled item without touching open state (trigger arrow keys). */
	focusMenuItem: (mode: "first" | "last") => void;
	/** The registered menu element, if one is mounted — ContextMenu uses it for in-menu right-clicks. */
	menuEl: () => HTMLDivElement | undefined;
};

/** The anchor description `createMenu` needs from its host component (Dropdown, ContextMenu). */
export type MenuAnchorOptions = {
	/** Namespace for the generated menu id ("dropdown-…", "context-menu-…"). */
	idPrefix: string;
	/** The anchor target while open: Dropdown's trigger element, or ContextMenu's virtual pointer rect. */
	target: () => AnchorTarget | undefined;
	/** The host's wrapper element: outside pointer presses and the Escape hold are scoped to it. */
	wrapper: () => HTMLElement | undefined;
	/** Where focus returns on close(true): the trigger, or the element the menu was opened from. */
	focusRestore: () => HTMLElement | undefined;
	/** Flip and shift when the preferred placement overflows the viewport. */
	avoidCollisions: () => boolean;
};

// Dropdown items render outside a Dropdown (docs demo fragments, ContextMenu items live under an
// inner provider), so the context is nullable — a default-less context throws on read without a
// Provider in 2.0.
export const MenuContext = createContext<MenuContextValue | null>(null);

/**
 * Dropdown's menu controller, shared with ContextMenu: open state, roving focus over the enabled
 * `role="menuitem"`s, the menu's arrow/Home/End/Tab keys, the Escape-hold rule, outside-click close
 * and the top-layer anchoring. Must run in component scope (it registers listeners and an effect).
 */
export function createMenu(anchor: MenuAnchorOptions): MenuController {
	const [open, setOpen] = createSignal(false);
	const menuId = `${anchor.idPrefix}-${createUniqueId()}`;
	let menu_ref: HTMLDivElement | undefined;
	let menu_align: DropdownMenuAlign = "end";
	// The focus mode for the open that follows. A plain variable, not a signal: the anchored-panel
	// effect's apply (untracked) reads it via onShown, and a signal read there is a
	// STRICT_READ_UNTRACKED diagnostic. Every openWith also opens, so the mode is set at the open.
	let pending_focus: FocusMode = "menu";

	const close = (restore_focus: boolean) => {
		setOpen(false);
		if (restore_focus) anchor.focusRestore()?.focus();
	};

	const openWith = (mode: FocusMode) => {
		pending_focus = mode;
		setOpen(true);
	};

	/** Enabled menu items, in DOM order: the roving set. Native disabled and aria-disabled are both skipped. */
	const menuItems = () =>
		Array.from(menu_ref?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []).filter(
			(el) => !el.hasAttribute("disabled") && el.getAttribute("aria-disabled") !== "true",
		);

	const focusMenuItem = (mode: "first" | "last") => {
		const items = menuItems();
		(mode === "first" ? items.at(0) : items.at(-1))?.focus();
	};

	const moveFocus = (direction: 1 | -1) => {
		const items = menuItems();
		const active = document.activeElement;
		const index = active instanceof HTMLElement ? items.indexOf(active) : -1;
		const next =
			index === -1 ? (direction === 1 ? 0 : items.length - 1) : (index + direction + items.length) % items.length;
		focusByKey(items.at(next));
	};

	const handleMenuKeyDown = (e: KeyboardEvent) => {
		if (e.key === "Tab") {
			close(false);
			return;
		}
		if (e.key === "ArrowDown") {
			e.preventDefault();
			moveFocus(1);
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			moveFocus(-1);
		} else if (e.key === "Home") {
			e.preventDefault();
			focusByKey(menuItems().at(0));
		} else if (e.key === "End") {
			e.preventDefault();
			focusByKey(menuItems().at(-1));
		}
	};

	const registerMenu = (el: HTMLDivElement, align: DropdownMenuAlign) => {
		menu_ref = el;
		menu_align = align;
		el.addEventListener("keydown", handleMenuKeyDown);
	};

	// Native listener on the wrapper (not Solid's delegated onKeyDown, which runs at document):
	// Escape must stop here — with stopPropagation, so Modal's document listener never also sees it —
	// whether it was pressed on the trigger or inside the menu.
	const handleWrapperKeyDown = (e: KeyboardEvent) => {
		if (e.key !== "Escape" || !open()) return;
		close(true);
		e.stopPropagation();
	};

	const handlePointerDown = (e: PointerEvent) => {
		if (!open()) return;
		if (e.target instanceof Node && anchor.wrapper()?.contains(e.target)) return;
		close(false);
	};

	useDocumentListener("pointerdown", handlePointerDown);
	useElementListener(() => anchor.wrapper(), "keydown", handleWrapperKeyDown);

	useAnchoredPanel({
		open,
		trigger: anchor.target,
		panel: () => menu_ref,
		side: () => "bottom",
		align: () => menu_align,
		avoidCollisions: anchor.avoidCollisions,
		// Focus logic runs after the menu is anchored: a display:none menu can't take focus.
		onShown: (panel) => {
			if (pending_focus === "menu") panel.focus();
			else focusMenuItem(pending_focus);
		},
	});

	return { open, close, openWith, focusMenuItem, menuId, registerMenu, menuEl: () => menu_ref };
}

export function Dropdown(props: DropdownProps) {
	let container_ref: HTMLDivElement | undefined;
	// HTMLElement satisfies AnchorTarget; kept concrete for the focus-restore below.
	let trigger_ref: HTMLElement | undefined;
	const menu = createMenu({
		idPrefix: "dropdown",
		target: () => trigger_ref,
		wrapper: () => container_ref,
		focusRestore: () => trigger_ref,
		avoidCollisions: () => props.avoidCollisions ?? true,
	});

	// Enter/Space on a native button already arrive as click with detail 0 — that is the keyboard path.
	const triggerProps: DropdownTriggerProps = {
		ref: (el) => (trigger_ref = el),
		onClick: (e) => {
			if (menu.open()) menu.close(false);
			else menu.openWith(e.detail >= 1 ? "menu" : "first");
		},
		onKeyDown: (e) => {
			if (e.key === "ArrowDown") {
				e.preventDefault();
				if (menu.open()) menu.focusMenuItem("first");
				else menu.openWith("first");
			} else if (e.key === "ArrowUp") {
				e.preventDefault();
				if (menu.open()) menu.focusMenuItem("last");
				else menu.openWith("last");
			}
		},
		get "aria-expanded"() {
			return ariaBool(menu.open());
		},
		"aria-controls": menu.menuId,
		"aria-haspopup": "menu",
	};

	return (
		<MenuContext value={menu}>
			<div ref={(el) => (container_ref = el)} class="dropdown">
				{props.trigger(triggerProps)}
				{props.children}
			</div>
		</MenuContext>
	);
}

export function DropdownMenu(props: DropdownMenuProps) {
	const ctx = useContext(MenuContext);
	const align = () => props.align ?? "end";

	return (
		<Show when={ctx?.open()}>
			<div
				ref={(el) => ctx?.registerMenu(el, align())}
				id={ctx?.menuId}
				role="menu"
				tabindex={-1}
				class={["dropdown-menu", { "dropdown-menu-start": align() === "start" }]}
			>
				{props.children}
			</div>
		</Show>
	);
}

export function DropdownItem(props: DropdownItemProps) {
	const rest = omit(props, "onClick", "active", "shortcut", "children");
	const ctx = useContext(MenuContext);
	const shortcut = slot(() => props.shortcut);

	const handleClick = () => {
		props.onClick?.();
		ctx?.close(true);
	};

	return (
		<button
			type="button"
			role="menuitem"
			tabindex={-1}
			class={["dropdown-item", { active: props.active }]}
			onClick={handleClick}
			{...rest}
		>
			{props.children}
			<Show when={shortcut.filled()}>
				<span class="dropdown-shortcut">{shortcut()}</span>
			</Show>
		</button>
	);
}

export function DropdownDivider() {
	return <div class="dropdown-divider" role="separator" />;
}
