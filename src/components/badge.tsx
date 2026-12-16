import { omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./button";
import { IconClose } from "./icon";

export type BadgeVariant = "default" | "success" | "error" | "warning" | "info" | "accent";
export type BadgeSize = "sm" | "md";
/** `pill` is the status badge; `square` is the Chip — outline only, for tags and counts; `plain` is the quiet count. */
export type BadgeShape = "pill" | "square" | "plain";

export type BadgeProps = {
	variant?: BadgeVariant;
	/** Leading status dot in the badge's colour */
	dot?: boolean;
	size?: BadgeSize;
	shape?: BadgeShape;
	/** When provided, renders a remove button */
	onRemove?: (e: MouseEvent) => void;
	/** Accessible label for the remove button */
	removeLabel?: string;
} & JSX.HTMLAttributes<HTMLSpanElement>;

const variantClasses: Record<BadgeVariant, string> = {
	default: "",
	success: "badge-success",
	error: "badge-error",
	warning: "badge-warning",
	info: "badge-info",
	accent: "badge-accent",
};

export function Badge(props: BadgeProps) {
	const rest = omit(props, "variant", "dot", "size", "shape", "class", "children", "onRemove", "removeLabel");
	const variant = () => props.variant ?? "default";

	return (
		<span
			class={[
				"badge",
				variant() !== "default" && variantClasses[variant()],
				props.size === "sm" && "badge-sm",
				props.shape === "square" && "badge-square",
				props.shape === "plain" && "badge-plain",
				props.onRemove && "badge-removable",
				props.class,
			]}
			{...rest}
		>
			<Show when={props.dot}>
				<span class="badge-dot" aria-hidden="true" />
			</Show>
			{props.children}
			<Show when={props.onRemove}>
				<Button
					variant="ghost"
					icon
					size="sm"
					class="badge-remove"
					label={props.removeLabel ?? "Remove"}
					aria-label={props.removeLabel ?? "Remove"}
					onClick={(e) => {
						e.stopPropagation();
						props.onRemove?.(e);
					}}
				>
					<IconClose size={12} />
				</Button>
			</Show>
		</span>
	);
}
