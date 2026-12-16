import { omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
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
	const rest = omit(props, "icon", "title", "description", "size", "class", "children");
	const icon = slot(() => props.icon);

	return (
		<div class={["empty", { "empty-sm": props.size === "sm" }, props.class]} {...rest}>
			<Show when={icon.filled()}>
				<div class="empty-icon">{icon()}</div>
			</Show>
			{props.title && <h3 class="empty-title">{props.title}</h3>}
			{props.description && <p class="empty-description">{props.description}</p>}
			{props.children}
		</div>
	);
}
export type { EmptyProps };
