import { type JSX, children, createEffect, createSignal, createUniqueId, onCleanup, splitProps } from "solid-js";
import { isServer } from "solid-js/web";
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
	const [local, rest] = splitProps(props, ["content", "children", "placement", "class"]);
	const id = createUniqueId();
	const tooltipId = `tooltip-${id}`;
	const [open, setOpen] = createSignal(false);
	const trigger = children(() => local.children);
	let wrapper_ref: HTMLSpanElement | undefined;
	let bubble_ref: HTMLSpanElement | undefined;

	createEffect(() => {
		if (isServer) return;
		const first = trigger.toArray().find((node): node is Element => node instanceof Element);
		if (!first) return;
		const existing = first.getAttribute("aria-describedby");
		const ids = new Set((existing ?? "").split(" ").filter(Boolean));
		ids.add(tooltipId);
		first.setAttribute("aria-describedby", [...ids].join(" "));
	});

	// Anchoring takes over while open; the cleanup hides the bubble when open flips false. Without
	// the Popover API (happy-dom) stop is undefined and the `hidden` attribute drives visibility.
	createEffect(() => {
		if (isServer || !open() || !wrapper_ref || !bubble_ref) return;
		const stop = anchorPanel(wrapper_ref, bubble_ref, {
			side: local.placement ?? "top",
			align: "center",
			avoidCollisions: true,
		});
		if (stop) onCleanup(stop);
	});

	const classes = () => `tooltip tooltip-${local.placement ?? "top"} ${local.class ?? ""}`.trim();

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
				{local.content}
			</span>
		</span>
	);
}
