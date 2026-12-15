import { type JSX, splitProps } from "solid-js";
import { Separator, type SeparatorVerticalProps } from "./separator";

export type ToolbarOrientation = "horizontal" | "vertical";

export type ToolbarProps = {
	/** Accessible name for the toolbar; required by the APG toolbar pattern. */
	label: string;
	orientation?: ToolbarOrientation;
	children: JSX.Element;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "children" | "aria-label" | "role" | "aria-orientation">;

/**
 * Focusable toolbar entries, in DOM order. Wrappers (Tooltip, Popover, Dropdown triggers) are
 * descended into; panels opened inside the toolbar (menu, dialog, listbox) are excluded so an
 * open menu's items never join the roving set — unless the panel is outside the toolbar
 * entirely (a toolbar inside a Modal must still rove).
 */
const ENTRY_SELECTOR = 'button, [role="button"], a[href]';
const PANEL_SELECTOR = '[role="menu"], [role="dialog"], [role="listbox"]';
const TEXT_ENTRY_SELECTOR = "input, textarea, select";

const isEntry = (root: HTMLElement) => (el: HTMLElement) => {
	if (el.matches(":disabled") || el.getAttribute("aria-disabled") === "true") return false;
	// Opened panels INSIDE the toolbar (menu, dialog, listbox) never join the roving set;
	// a panel OUTSIDE the toolbar (a toolbar inside a Modal) must not disqualify entries.
	const panel = el.closest(PANEL_SELECTOR);
	return panel === null || !root.contains(panel);
};

/** Re-read on every use — item order is never cached. */
const entriesOf = (root: HTMLElement | undefined) =>
	root ? Array.from(root.querySelectorAll<HTMLElement>(ENTRY_SELECTOR)).filter(isEntry(root)) : [];

export function Toolbar(props: ToolbarProps) {
	const [local, rest] = splitProps(props, ["label", "orientation", "class", "children"]);
	let root_ref: HTMLDivElement | undefined;

	const vertical = () => local.orientation === "vertical";
	const classes = () => `toolbar ${vertical() ? "toolbar-vertical" : ""} ${local.class ?? ""}`.trim();

	/** focusin runs next.focus() synchronously, so the tab stop moves with focus. */
	const applyRoving = (focused: HTMLElement | null | undefined) => {
		for (const entry of entriesOf(root_ref)) entry.tabIndex = entry === focused ? 0 : -1;
	};

	const handleFocusIn = (event: FocusEvent) => {
		if (!(event.target instanceof HTMLElement)) return;
		if (!entriesOf(root_ref).includes(event.target)) return;
		applyRoving(event.target);
	};

	const handleKeyDown = (event: KeyboardEvent) => {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const target = event.target;
		if (!(target instanceof Element)) return;
		if (target.matches(TEXT_ENTRY_SELECTOR)) return;
		if (target instanceof HTMLElement && target.isContentEditable) return;
		// Horizontal toolbars ignore Up/Down so a Dropdown trigger can open on ArrowDown.
		const backward = vertical() ? "ArrowUp" : "ArrowLeft";
		const forward = vertical() ? "ArrowDown" : "ArrowRight";
		if (event.key !== forward && event.key !== backward && event.key !== "Home" && event.key !== "End") return;
		const entries = entriesOf(root_ref);
		const current = document.activeElement instanceof HTMLElement ? entries.indexOf(document.activeElement) : -1;
		if (current === -1) return;
		const next =
			event.key === backward
				? entries.at((current - 1 + entries.length) % entries.length)
				: event.key === forward
					? entries.at((current + 1) % entries.length)
					: event.key === "Home"
						? entries.at(0)
						: entries.at(-1);
		event.preventDefault();
		next?.focus();
	};

	const setupRoot = (el: HTMLDivElement) => {
		root_ref = el;
		// focusin (bubble) + focus (capture): happy-dom's focus() fires no bubbling focusin,
		// so the capture-phase focus listener is what keeps the tab stop moving in tests.
		el.addEventListener("focus", handleFocusIn, true);
		el.addEventListener("focusin", handleFocusIn);
		el.addEventListener("keydown", handleKeyDown);
		// One isolated initial tab stop (APG toolbar): the first enabled entry keeps its
		// natural tabbability, every other entry becomes tabindex -1. The element's ref runs
		// BEFORE its children are inserted, so also re-apply once the tree is settled.
		applyRoving(entriesOf(el).at(0));
		queueMicrotask(() => {
			applyRoving(entriesOf(el).at(0));
		});
	};

	return (
		<div
			ref={setupRoot}
			role="toolbar"
			aria-label={local.label}
			aria-orientation={vertical() ? "vertical" : undefined}
			class={classes()}
			{...rest}
		>
			{local.children}
		</div>
	);
}

export type ToolbarSeparatorProps = Omit<SeparatorVerticalProps, "class" | "orientation"> & {
	class?: string;
	orientation?: "vertical";
};

/** A vertical separator for use between toolbar entries. */
export function ToolbarSeparator(props: ToolbarSeparatorProps) {
	const [local, rest] = splitProps(props, ["class", "orientation"]);
	const classes = ["toolbar-separator", local.class].filter(Boolean).join(" ");
	return <Separator orientation="vertical" class={classes} {...rest} />;
}
