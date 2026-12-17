import { type Accessor, createEffect, onSettled } from "solid-js";
import { isServer } from "@solidjs/web";
import { anchorPanel, type AnchorAlign, type AnchorSide, type AnchorTarget } from "./anchor";

/**
 * Shared lifecycle for anchored, non-modal panels (Popover, Dropdown, MultiSelect — and Combobox,
 * DatePicker, ContextMenu after them). This module owns the 0.4.0 overlay rules; every overlay
 * component goes through it instead of re-deriving them:
 *
 * - An open panel renders in the top layer (Popover API) and is pinned to its trigger with viewport
 *   coordinates, so no ancestor's overflow, transform, container-type or z-index can clip it
 *   (`useAnchoredPanel` → `anchor.ts`). Without the Popover API the panel keeps its CSS fallback.
 * - Escape is held by a NATIVE keydown listener on the component's own wrapper
 *   (`useElementListener`), with `stopPropagation()` only when it closed something — never a
 *   capture-phase document listener and never Solid's delegated `onKeyDown` (which runs at
 *   document), or an overlay inside a Modal would close the Modal too.
 * - Document-level listeners (outside-click, keydown) go through `useDocumentListener`, which owns
 *   the onSettled/isServer lifecycle.
 * - `useAnchoredPanel` is the ONE place a `createEffect` lives, in the 2.0 split form: the compute
 *   reads the anchor settings, the apply reads the trigger/panel refs (they exist only after the
 *   DOM commit) and does the DOM work (anchor first — a display:none panel can't take focus — then
 *   `onShown`), and the apply's returned cleanup tears the anchoring down.
 */

export type AnchoredPanelOptions = {
	open: Accessor<boolean>;
	trigger: () => AnchorTarget | undefined;
	panel: () => HTMLElement | undefined;
	side: Accessor<AnchorSide>;
	align: Accessor<AnchorAlign>;
	/** Flip and shift when the preferred placement overflows the viewport. Default true. */
	avoidCollisions?: Accessor<boolean>;
	/**
	 * Keep the first resolved side until close (DatePicker): paging months changes the panel's
	 * height, and a flip would move the panel under the pointer. Horizontal clamping and the
	 * `--anchor-available-height` cap still apply. Default false.
	 */
	keepSide?: Accessor<boolean>;
	/** Called after the panel is anchored, while open — focus the panel or its search input here. */
	onShown?: (panel: HTMLElement) => void;
};

/**
 * Anchors `panel` to `trigger` while `open()`. The compute re-runs on open (and on side/align/
 * avoidCollisions changes), so the apply re-anchors and the previous apply's cleanup tears the
 * previous anchoring down — a panel that reopens (new element from `<Show>`) is re-anchored.
 */
export function useAnchoredPanel(options: AnchoredPanelOptions): void {
	createEffect(
		() => ({
			open: options.open(),
			side: options.side(),
			align: options.align(),
			avoidCollisions: (options.avoidCollisions ?? (() => true))(),
			keepSide: (options.keepSide ?? (() => false))(),
		}),
		(state) => {
			if (isServer || !state.open) return;
			// The refs are plain variables, read here (the apply runs after this flush's DOM commit) and
			// not in the compute: the compute runs before the open panel's `<Show>` body exists.
			const trigger = options.trigger();
			const panel = options.panel();
			if (!trigger || !panel) return;
			const stop = anchorPanel(trigger, panel, {
				side: state.side,
				// Re-read: a plain-variable align (Dropdown's, set by the menu's ref) isn't known in the
				// compute, which runs before the open panel's `<Show>` body exists.
				align: options.align(),
				avoidCollisions: state.avoidCollisions,
				keepSide: state.keepSide,
			});
			options.onShown?.(panel);
			return () => stop?.();
		},
	);
}

/** A document listener for the component's lifetime, with the isServer guards in one place. */
export function useDocumentListener<K extends keyof DocumentEventMap>(
	type: K,
	handler: (event: DocumentEventMap[K]) => void,
	options?: AddEventListenerOptions,
): void {
	onSettled(() => {
		if (isServer) return;
		document.addEventListener(type, handler, options);
		return () => {
			document.removeEventListener(type, handler, options);
		};
	});
}

/**
 * A native listener on the wrapper element for the component's lifetime. Must be a native
 * listener (not Solid's delegated `onKeyDown`, which runs at document) so an overlay can hold
 * Escape before an enclosing Modal's document listener sees it.
 */
export function useElementListener<K extends keyof HTMLElementEventMap>(
	get_target: () => HTMLElement | undefined,
	type: K,
	handler: (event: HTMLElementEventMap[K]) => void,
): void {
	onSettled(() => {
		if (isServer) return;
		const target = get_target();
		if (!target) return;
		target.addEventListener(type, handler);
		return () => {
			target.removeEventListener(type, handler);
		};
	});
}
