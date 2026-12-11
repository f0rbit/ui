import {
	type JSX,
	Show,
	createContext,
	createEffect,
	createSignal,
	createUniqueId,
	onCleanup,
	onMount,
	splitProps,
	useContext,
} from "solid-js";
import { isServer } from "solid-js/web";
import { anchorPanel } from "./anchor";
import { slot } from "./slot";

export type DropdownMenuAlign = "start" | "end";

/** Spread onto the trigger element, e.g. `trigger={(p) => <Button variant="secondary" {...p}>actions</Button>}`. */
export type DropdownTriggerProps = {
	ref: (el: HTMLElement) => void;
	onClick: (e: MouseEvent) => void;
	onKeyDown: (e: KeyboardEvent) => void;
	"aria-haspopup": "menu";
	"aria-expanded": boolean;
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

type DropdownContextValue = {
	open: () => boolean;
	close: (restore_focus: boolean) => void;
	menuId: string;
	registerMenu: (el: HTMLDivElement, align: DropdownMenuAlign) => void;
};

const DropdownContext = createContext<DropdownContextValue>();

type FocusMode = "first" | "last" | "menu";

export function Dropdown(props: DropdownProps) {
	const [local] = splitProps(props, ["trigger", "children", "avoidCollisions"]);
	const [open, setOpen] = createSignal(false);
	const [focusMode, setFocusMode] = createSignal<FocusMode>("menu");
	const menuId = `dropdown-${createUniqueId()}`;
	let container_ref: HTMLDivElement | undefined;
	let menu_ref: HTMLDivElement | undefined;
	let trigger_ref: HTMLElement | undefined;
	let menu_align: DropdownMenuAlign = "end";

	const close = (restore_focus: boolean) => {
		setOpen(false);
		if (restore_focus) trigger_ref?.focus();
	};

	const openWith = (mode: FocusMode) => {
		setFocusMode(mode);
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
		items.at(next)?.focus();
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
			focusMenuItem("first");
		} else if (e.key === "End") {
			e.preventDefault();
			focusMenuItem("last");
		}
	};

	const registerMenu = (el: HTMLDivElement, align: DropdownMenuAlign) => {
		menu_ref = el;
		menu_align = align;
		el.addEventListener("keydown", handleMenuKeyDown);
	};

	const handleTriggerKeyDown = (e: KeyboardEvent) => {
		if (e.key === "ArrowDown") {
			e.preventDefault();
			if (open()) focusMenuItem("first");
			else openWith("first");
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			if (open()) focusMenuItem("last");
			else openWith("last");
		}
	};

	// Native listener on the wrapper (not Solid's delegated onKeyDown, which runs at document):
	// Escape must stop here — with stopPropagation, so Modal's document listener never also sees it —
	// whether it was pressed on the trigger or inside the menu.
	const handleContainerKeyDown = (e: KeyboardEvent) => {
		if (e.key !== "Escape" || !open()) return;
		close(true);
		e.stopPropagation();
	};

	// Enter/Space on a native button already arrive as click with detail 0 — that is the keyboard path.
	const triggerProps: DropdownTriggerProps = {
		ref: (el) => (trigger_ref = el),
		onClick: (e) => {
			if (open()) close(false);
			else openWith(e.detail >= 1 ? "menu" : "first");
		},
		onKeyDown: handleTriggerKeyDown,
		get "aria-expanded"() {
			return open();
		},
		"aria-controls": menuId,
		"aria-haspopup": "menu",
	};

	const handlePointerDown = (e: PointerEvent) => {
		if (!open()) return;
		if (e.target instanceof Node && container_ref?.contains(e.target)) return;
		close(false);
	};

	onMount(() => {
		if (isServer) return;
		document.addEventListener("pointerdown", handlePointerDown);
		container_ref?.addEventListener("keydown", handleContainerKeyDown);
	});

	onCleanup(() => {
		if (isServer) return;
		document.removeEventListener("pointerdown", handlePointerDown);
		container_ref?.removeEventListener("keydown", handleContainerKeyDown);
	});

	// Anchor first: a display:none menu can't take focus, so the menu must be shown and measured
	// before the focus logic below runs.
	createEffect(() => {
		if (isServer || !open() || !menu_ref || !trigger_ref) return;
		const stop = anchorPanel(trigger_ref, menu_ref, {
			side: "bottom",
			align: menu_align,
			avoidCollisions: local.avoidCollisions ?? true,
		});
		onCleanup(() => stop?.());
		const mode = focusMode();
		if (mode === "menu") menu_ref.focus();
		else focusMenuItem(mode);
	});

	return (
		<DropdownContext.Provider value={{ open, close, menuId, registerMenu }}>
			<div ref={(el) => (container_ref = el)} class="dropdown">
				{local.trigger(triggerProps)}
				{local.children}
			</div>
		</DropdownContext.Provider>
	);
}

export function DropdownMenu(props: DropdownMenuProps) {
	const ctx = useContext(DropdownContext);
	const align = () => props.align ?? "end";
	const classes = () => `dropdown-menu ${align() === "start" ? "dropdown-menu-start" : ""}`.trim();

	return (
		<Show when={ctx?.open()}>
			<div ref={(el) => ctx?.registerMenu(el, align())} id={ctx?.menuId} role="menu" tabIndex={-1} class={classes()}>
				{props.children}
			</div>
		</Show>
	);
}

export function DropdownItem(props: DropdownItemProps) {
	const [local, rest] = splitProps(props, ["onClick", "active", "shortcut", "children"]);
	const ctx = useContext(DropdownContext);
	const shortcut = slot(() => local.shortcut);

	const handleClick = () => {
		local.onClick?.();
		ctx?.close(true);
	};

	const classes = () => `dropdown-item ${local.active ? "active" : ""}`.trim();

	return (
		<button type="button" role="menuitem" tabIndex={-1} class={classes()} onClick={handleClick} {...rest}>
			{local.children}
			<Show when={shortcut.filled()}>
				<span class="dropdown-shortcut">{shortcut()}</span>
			</Show>
		</button>
	);
}

export function DropdownDivider() {
	return <div class="dropdown-divider" role="separator" />;
}
