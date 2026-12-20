import { type Accessor, children, createEffect, createSignal, createUniqueId, onSettled } from "solid-js";
import { isServer, type JSX } from "@solidjs/web";
import type { AnchorAlign, AnchorSide } from "./anchor";
import { useAnchoredPanel, useDocumentListener, useElementListener } from "./overlay";

/**
 * The one hover/focus/Escape core behind Tooltip and HoverCard. The component owns its markup and
 * binds `on.*` to the wrapper's events; this owns the open state, the timers, the describedby
 * wiring, the anchoring and Escape. Tooltip's flags are its frozen 1.0 behaviour (instant, not
 * hoverable, emulated touch hover, focus opens however it arrived); HoverCard's differ.
 *
 * Tap-twice (HoverCard on touch): the decision is made per gesture from the press's own
 * `pointerType`, never from media queries. A native capture-phase `pointerdown` on the wrapper
 * records a touch press; a capture-phase `click` swallows the FIRST tap (and only while the panel is
 * closed) and opens it. Keyboard, assistive-tech (`detail === 0`), mouse and pen clicks are never
 * touched, so the link always stays reachable. A tap-opened panel closes on an outside `pointerdown`
 * (never `click`, which the swallow would hide), Escape or a second tap; never on blur or leave.
 */

export type HoverTouchMode = "emulated-hover" | "tap-twice";
export type HoverOpenedBy = "hover" | "focus" | "tap";
export type HoverSchedule = (fn: () => void, ms: number) => () => void;

export type HoverPanelOptions = {
	/** The panel id is `${idPrefix}-${uniqueId}`. */
	idPrefix: string;
	/** The trigger JSX; its first element gets `aria-describedby`. */
	trigger: () => JSX.Element;
	side: Accessor<AnchorSide>;
	align: Accessor<AnchorAlign>;
	/** ms; 0 opens synchronously. */
	openDelay: Accessor<number>;
	/** ms; 0 closes synchronously. Ignored while `hoverable` is false. */
	closeDelay: Accessor<number>;
	/** The pointer may travel into the panel without closing it (WCAG 1.4.13). */
	hoverable: boolean;
	touch: HoverTouchMode;
	/** Whether focus caused by a pointer press opens the panel. */
	pointerFocusOpens: boolean;
	/** Injected timers; returns the cancel function. Defaults to setTimeout/clearTimeout. */
	schedule?: HoverSchedule;
};

export type HoverPanel = {
	id: string;
	open: Accessor<boolean>;
	openedBy: Accessor<HoverOpenedBy | undefined>;
	/** The resolved trigger; render it where the trigger goes. */
	trigger: ReturnType<typeof children>;
	wrapperRef: (el: HTMLElement) => void;
	panelRef: (el: HTMLElement) => void;
	/** Bind to the wrapper's mouseenter/pointerenter, mouseleave/pointerleave, focusin and focusout. */
	on: {
		enter: (event: Event) => void;
		leave: (event: Event) => void;
		focusIn: () => void;
		focusOut: () => void;
	};
};

/** A tap that drifts further than this from its press is not a tap on the trigger. */
const TAP_SLOP = 10;

const defaultSchedule: HoverSchedule = (fn, ms) => {
	const timer = setTimeout(fn, ms);
	return () => {
		clearTimeout(timer);
	};
};

const inside = (node: Element | undefined, target: EventTarget | null): boolean =>
	node !== undefined && target instanceof Node && node.contains(target);

export function useHoverPanel(options: HoverPanelOptions): HoverPanel {
	const id = `${options.idPrefix}-${createUniqueId()}`;
	const schedule = options.schedule ?? defaultSchedule;
	const trigger = children(options.trigger);
	const [open, setOpen] = createSignal(false);
	const [openedBy, setOpenedBy] = createSignal<HoverOpenedBy | undefined>(undefined);
	let wrapper_ref: HTMLElement | undefined;
	let panel_ref: HTMLElement | undefined;
	// Plain mirrors of the signals: Solid 2 reads lag writes, and the decisions below (Escape,
	// swallow-or-not) must see the state a previous event in the same frame left behind.
	let is_open = false;
	let opened_by: HoverOpenedBy | undefined;
	let pending: (() => void) | undefined;
	let pointer_pressed = false;

	const commit = (next: HoverOpenedBy | undefined) => {
		opened_by = next;
		is_open = next !== undefined;
		setOpenedBy(next);
		setOpen(is_open);
	};
	const cancel = () => {
		pending?.();
		pending = undefined;
	};
	const later = (ms: number, run: () => void) => {
		cancel();
		if (ms <= 0) {
			run();
			return;
		}
		pending = schedule(() => {
			pending = undefined;
			run();
		}, ms);
	};
	const close = () => {
		cancel();
		commit(undefined);
	};

	const ignoredTouch = (event: Event): boolean =>
		options.touch === "tap-twice" && "pointerType" in event && event.pointerType === "touch";

	// The trigger's first element points at the panel. The compute tracks the resolved children; the
	// apply does the DOM write. The predicate is SSR-safe: 2.0 effects run their compute during SSR,
	// where the `Element` global doesn't exist.
	createEffect(
		() => trigger.toArray().find((node): node is Element => typeof Element === "function" && node instanceof Element),
		(first) => {
			if (isServer || !first) return;
			const existing = first.getAttribute("aria-describedby");
			const ids = new Set((existing ?? "").split(" ").filter(Boolean));
			ids.add(id);
			first.setAttribute("aria-describedby", [...ids].join(" "));
		},
	);

	useAnchoredPanel({
		open,
		trigger: () => wrapper_ref,
		panel: () => panel_ref,
		side: options.side,
		align: options.align,
	});

	// Escape (WCAG 1.4.13: dismissible) is held on the wrapper before an enclosing Modal sees it, and
	// only when it actually closed something.
	useElementListener(
		() => wrapper_ref,
		"keydown",
		(event) => {
			if (event.key !== "Escape" || !is_open) return;
			event.stopPropagation();
			close();
		},
	);

	if (!options.pointerFocusOpens) {
		// Focus that follows a pointer press opens nothing; focus after any keydown (Tab included,
		// which lands on the previous element) is the keyboard's.
		useDocumentListener(
			"pointerdown",
			() => {
				pointer_pressed = true;
			},
			{ capture: true },
		);
		useDocumentListener(
			"keydown",
			() => {
				pointer_pressed = false;
			},
			{ capture: true },
		);
	}

	if (options.touch === "tap-twice") {
		let touch_press: { x: number; y: number } | undefined;
		onSettled(() => {
			const wrapper = wrapper_ref;
			if (isServer || !wrapper) return;
			const onPointerDown = (event: PointerEvent) => {
				touch_press = event.pointerType === "touch" ? { x: event.clientX, y: event.clientY } : undefined;
			};
			const onKeyDown = () => {
				touch_press = undefined;
			};
			const onClick = (event: MouseEvent) => {
				const press = touch_press;
				touch_press = undefined;
				if (!press || event.detail < 1 || inside(panel_ref, event.target)) return;
				if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > TAP_SLOP) return;
				if (is_open) {
					// The second tap: the default action runs, and a tap-opened panel closes with it.
					if (opened_by === "tap") close();
					return;
				}
				event.preventDefault();
				event.stopPropagation();
				cancel();
				commit("tap");
			};
			wrapper.addEventListener("pointerdown", onPointerDown, true);
			wrapper.addEventListener("keydown", onKeyDown, true);
			wrapper.addEventListener("click", onClick, true);
			return () => {
				wrapper.removeEventListener("pointerdown", onPointerDown, true);
				wrapper.removeEventListener("keydown", onKeyDown, true);
				wrapper.removeEventListener("click", onClick, true);
			};
		});
		// An outside press dismisses; a press on ANOTHER card's trigger lands here too, so at most
		// one tap-opened card exists without any module-level state.
		useDocumentListener("pointerdown", (event) => {
			if (opened_by !== "tap" || inside(wrapper_ref, event.target)) return;
			close();
		});
	}

	return {
		id,
		open,
		openedBy,
		trigger,
		wrapperRef: (el) => {
			wrapper_ref = el;
		},
		panelRef: (el) => {
			panel_ref = el;
		},
		on: {
			enter: (event) => {
				if (ignoredTouch(event)) return;
				if (is_open) {
					cancel();
					return;
				}
				later(options.openDelay(), () => {
					commit("hover");
				});
			},
			leave: (event) => {
				if (ignoredTouch(event) || opened_by === "tap") return;
				if (!is_open) {
					cancel();
					return;
				}
				later(options.hoverable ? options.closeDelay() : 0, () => {
					commit(undefined);
				});
			},
			focusIn: () => {
				if (is_open) {
					cancel();
					return;
				}
				if (!options.pointerFocusOpens && pointer_pressed) return;
				cancel();
				commit("focus");
			},
			focusOut: () => {
				if (opened_by === "tap") return;
				close();
			},
		},
	};
}
