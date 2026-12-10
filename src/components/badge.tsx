import { type JSX, splitProps, Show } from "solid-js";
import { Button } from "./button";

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

const CloseIcon = () => (
	<svg
		width="12"
		height="12"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path d="M18 6L6 18M6 6l12 12" />
	</svg>
);

export function Badge(props: BadgeProps) {
	const [local, rest] = splitProps(props, [
		"variant",
		"dot",
		"size",
		"shape",
		"class",
		"children",
		"onRemove",
		"removeLabel",
	]);

	const classes = () => {
		const parts = ["badge"];
		const variant = local.variant ?? "default";
		if (variant !== "default") {
			parts.push(variantClasses[variant]);
		}
		if (local.size === "sm") {
			parts.push("badge-sm");
		}
		if (local.shape === "square") {
			parts.push("badge-square");
		}
		if (local.shape === "plain") {
			parts.push("badge-plain");
		}
		if (local.onRemove) {
			parts.push("badge-removable");
		}
		if (local.class) {
			parts.push(local.class);
		}
		return parts.join(" ");
	};

	return (
		<span class={classes()} {...rest}>
			<Show when={local.dot}>
				<span class="badge-dot" aria-hidden="true" />
			</Show>
			{local.children}
			<Show when={local.onRemove}>
				<Button
					variant="ghost"
					icon
					size="sm"
					class="badge-remove"
					label={local.removeLabel ?? "Remove"}
					aria-label={local.removeLabel ?? "Remove"}
					onClick={(e) => {
						e.stopPropagation();
						local.onRemove?.(e);
					}}
				>
					<CloseIcon />
				</Button>
			</Show>
		</span>
	);
}
