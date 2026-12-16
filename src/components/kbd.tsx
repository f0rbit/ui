import { omit } from "solid-js";
import type { JSX } from "@solidjs/web";

export type KbdProps = JSX.HTMLAttributes<HTMLElement>;

export function Kbd(props: KbdProps) {
	const rest = omit(props, "class", "children");

	return (
		<kbd class={["kbd", props.class]} {...rest}>
			{props.children}
		</kbd>
	);
}
