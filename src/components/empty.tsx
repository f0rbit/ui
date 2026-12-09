import { type JSX, Show, splitProps } from "solid-js";
import { slot } from "./slot";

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
	const icon = slot(() => local.icon);
	const classes = () => ["empty", local.size === "sm" ? "empty-sm" : "", local.class ?? ""].filter(Boolean).join(" ");

	return (
		<div class={classes()} {...rest}>
			<Show when={icon.filled()}>
				<div class="empty-icon">{icon()}</div>
			</Show>
			{local.title && <h3 class="empty-title">{local.title}</h3>}
			{local.description && <p class="empty-description">{local.description}</p>}
			{local.children}
		</div>
	);
}
export type { EmptyProps };
