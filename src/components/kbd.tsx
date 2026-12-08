import { type JSX, splitProps } from "solid-js";

export type KbdProps = JSX.HTMLAttributes<HTMLElement>;

export function Kbd(props: KbdProps) {
	const [local, rest] = splitProps(props, ["class", "children"]);

	return (
		<kbd class={local.class ? `kbd ${local.class}` : "kbd"} {...rest}>
			{local.children}
		</kbd>
	);
}
