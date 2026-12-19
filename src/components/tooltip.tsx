import { omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { useHoverPanel } from "./hover-panel";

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
	const hover = useHoverPanel({
		idPrefix: "tooltip",
		trigger: () => props.children,
		side: () => props.placement ?? "top",
		align: () => "center",
		openDelay: () => 0,
		closeDelay: () => 0,
		hoverable: false,
		touch: "emulated-hover",
		pointerFocusOpens: true,
	});

	const classes = () => ["tooltip", `tooltip-${props.placement ?? "top"}`, props.class];

	return (
		<span
			ref={hover.wrapperRef}
			class={classes()}
			data-open={hover.open() ? "" : undefined}
			onMouseEnter={hover.on.enter}
			onMouseLeave={hover.on.leave}
			onFocusIn={hover.on.focusIn}
			onFocusOut={hover.on.focusOut}
			{...rest}
		>
			{hover.trigger()}
			<span
				id={hover.id}
				role="tooltip"
				class="tooltip-bubble tooltip-surface"
				ref={hover.panelRef}
				hidden={!hover.open()}
			>
				{props.content}
			</span>
		</span>
	);
}
