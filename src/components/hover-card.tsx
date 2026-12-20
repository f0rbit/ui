import { omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { AnchorAlign, AnchorSide } from "./anchor";
import { type HoverSchedule, useHoverPanel } from "./hover-panel";

export type HoverCardProps = {
	/** The card's content: one non-interactive line. It is the trigger's description, so no links or buttons inside. */
	content: JSX.Element;
	/** The trigger, usually a link. Its first element gets `aria-describedby` pointing at the card. */
	children: JSX.Element;
	/** The preferred side. The card flips to the other side when it doesn't fit. Default "bottom". */
	side?: AnchorSide;
	/** Which trigger edge the card lines up with. Default "start". */
	align?: AnchorAlign;
	/** ms of pointer hover before the card opens. Default 500. */
	openDelay?: number;
	/** ms after the pointer leaves the trigger and the card before it closes. Default 300. */
	closeDelay?: number;
	/** Injected timers (tests drive them manually); returns the cancel function. */
	schedule?: HoverSchedule;
} & Omit<JSX.HTMLAttributes<HTMLSpanElement>, "content">;

/**
 * A description card for a link: opens after a hover delay, immediately on keyboard focus, and on
 * touch the first tap opens it and the second follows the link. The card is `role="tooltip"` linked
 * with `aria-describedby`, so it is non-interactive; anything clickable belongs in a Popover.
 */
export function HoverCard(props: HoverCardProps) {
	const rest = omit(props, "content", "children", "side", "align", "openDelay", "closeDelay", "schedule", "class");
	const hover = useHoverPanel({
		idPrefix: "hover-card",
		trigger: () => props.children,
		side: () => props.side ?? "bottom",
		align: () => props.align ?? "start",
		openDelay: () => props.openDelay ?? 500,
		closeDelay: () => props.closeDelay ?? 300,
		hoverable: true,
		touch: "tap-twice",
		pointerFocusOpens: false,
		schedule: props.schedule,
	});

	return (
		<span
			ref={hover.wrapperRef}
			class={["hover-card", props.class]}
			data-open={hover.open() ? "" : undefined}
			data-opened-by={hover.openedBy()}
			onPointerEnter={hover.on.enter}
			onPointerLeave={hover.on.leave}
			onFocusIn={hover.on.focusIn}
			onFocusOut={hover.on.focusOut}
			{...rest}
		>
			{hover.trigger()}
			<span id={hover.id} role="tooltip" class="hover-card-panel" ref={hover.panelRef} hidden={!hover.open()}>
				{props.content}
			</span>
		</span>
	);
}
