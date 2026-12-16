import { children, createEffect, createSignal, createUniqueId, omit } from "solid-js";
import { isServer, type JSX } from "@solidjs/web";
import { anchorPanel } from "./anchor";

export type TooltipPlacement = "top" | "bottom";

export type TooltipProps = {
	content: JSX.Element;
	/** The trigger. Its first element gets `aria-describedby` pointing at the tooltip. */
	children: JSX.Element;
	/** The preferred side. The bubble flips to the other side and shifts inward when it would leave the viewport. */
	placement?: TooltipPlacement;
} & Omit<JSX.HTMLAttributes<HTMLSpanElement>, "content">;

/**
 * Shows `content` on hover and keyboard focus of the trigger, hides on Escape. The open bubble
 * renders in the top layer, pinned to the trigger and flipped/clamped inside the viewport; without
 * the Popover API the bubble keeps the CSS-placed fallback.
 */
export function Tooltip(props: TooltipProps) {
	const rest = omit(props, "content", "children", "placement", "class");
	const id = createUniqueId();
	const tooltipId = `tooltip-${id}`;
	const [open, setOpen] = createSignal(false);
	const trigger = children(() => props.children);
	let wrapper_ref: HTMLSpanElement | undefined;
	let bubble_ref: HTMLSpanElement | undefined;

	// The trigger's first element points at the tooltip. The compute tracks the resolved children;
	// the apply does the DOM write (with the isServer guard kept for SSR). The predicate is
	// SSR-safe: 2.0 effects run their compute during SSR, where the `Element` global doesn't exist.
	createEffect(
		() => trigger.toArray().find((node): node is Element => typeof Element === "function" && node instanceof Element),
		(first) => {
			if (isServer || !first) return;
			const existing = first.getAttribute("aria-describedby");
			const ids = new Set((existing ?? "").split(" ").filter(Boolean));
			ids.add(tooltipId);
			first.setAttribute("aria-describedby", [...ids].join(" "));
		},
	);

	// Anchoring takes over while open; the apply's returned cleanup unpins when open flips (or the
	// placement changes). Without the Popover API (happy-dom) stop is undefined and the `hidden`
	// attribute drives visibility. The refs are read in the APPLY (the phase-0 Popover bug: the
	// compute runs before the open bubble's DOM commit, so a ref read there is undefined).
	createEffect(
		() => ({ open: open(), side: props.placement ?? "top" }),
		(state) => {
			if (isServer || !state.open) return;
			const wrapper = wrapper_ref;
			const bubble = bubble_ref;
			if (!wrapper || !bubble) return;
			const stop = anchorPanel(wrapper, bubble, {
				side: state.side,
				align: "center",
				avoidCollisions: true,
			});
			return () => stop?.();
		},
	);

	const classes = () => ["tooltip", `tooltip-${props.placement ?? "top"}`, props.class];

	return (
		<span
			ref={(el) => (wrapper_ref = el)}
			class={classes()}
			data-open={open() ? "" : undefined}
			onMouseEnter={() => setOpen(true)}
			onMouseLeave={() => setOpen(false)}
			onFocusIn={() => setOpen(true)}
			onFocusOut={() => setOpen(false)}
			onKeyDown={(e) => {
				if (e.key === "Escape" && open()) {
					e.stopPropagation();
					setOpen(false);
				}
			}}
			{...rest}
		>
			{trigger()}
			<span
				id={tooltipId}
				role="tooltip"
				class="tooltip-bubble tooltip-surface"
				ref={(el) => (bubble_ref = el)}
				hidden={!open()}
			>
				{props.content}
			</span>
		</span>
	);
}
