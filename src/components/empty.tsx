import { type JSX, splitProps } from "solid-js";

type EmptyProps = {
	icon?: JSX.Element;
	title?: string;
	description?: string;
	/** `sm` is inline and left-aligned, for an empty state inside a section or card. Default `md`. */
	size?: "sm" | "md";
	children?: JSX.Element;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "title">;

export function Empty(props: EmptyProps): JSX.Element {
	const [local, rest] = splitProps(props, ["icon", "title", "description", "size", "class", "children"]);
	const classes = () => ["empty", local.size === "sm" ? "empty-sm" : "", local.class ?? ""].filter(Boolean).join(" ");

	return (
		<div class={classes()} {...rest}>
			{local.icon && <div class="empty-icon">{local.icon}</div>}
			{local.title && <h3 class="empty-title">{local.title}</h3>}
			{local.description && <p class="empty-description">{local.description}</p>}
			{local.children}
		</div>
	);
}
export type { EmptyProps };
