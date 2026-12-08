import { type JSX, children, createEffect, createSignal, createUniqueId, splitProps } from "solid-js";
import { isServer } from "solid-js/web";

export type TooltipPlacement = "top" | "bottom";

export type TooltipProps = {
	content: JSX.Element;
	/** The trigger. Its first element gets `aria-describedby` pointing at the tooltip. */
	children: JSX.Element;
	placement?: TooltipPlacement;
} & Omit<JSX.HTMLAttributes<HTMLSpanElement>, "content">;

/**
 * Shows `content` on hover and keyboard focus of the trigger, hides on Escape.
 * The bubble is the shared `.tooltip-surface` (also used by MiniChart's readout).
 */
export function Tooltip(props: TooltipProps) {
	const [local, rest] = splitProps(props, ["content", "children", "placement", "class"]);
	const id = createUniqueId();
	const tooltipId = `tooltip-${id}`;
	const [open, setOpen] = createSignal(false);
	const trigger = children(() => local.children);

	createEffect(() => {
		if (isServer) return;
		const first = trigger.toArray().find((node): node is Element => node instanceof Element);
		if (!first) return;
		const existing = first.getAttribute("aria-describedby");
		const ids = new Set((existing ?? "").split(" ").filter(Boolean));
		ids.add(tooltipId);
		first.setAttribute("aria-describedby", [...ids].join(" "));
	});

	const classes = () => `tooltip tooltip-${local.placement ?? "top"} ${local.class ?? ""}`.trim();

	return (
		<span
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
			<span id={tooltipId} role="tooltip" class="tooltip-bubble tooltip-surface" hidden={!open()}>
				{local.content}
			</span>
		</span>
	);
}
