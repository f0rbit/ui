import { omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";

type SeparatorBase = {
	/** Hidden from assistive technology (default true); `false` renders `role="separator"` instead. */
	decorative?: boolean;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "children">;

/** Horizontal is the default; a horizontal separator may carry a centred label. */
export type SeparatorHorizontalProps = {
	orientation?: "horizontal";
	/** Centred label (e.g. "or"), horizontal only */
	children?: JSX.Element;
} & SeparatorBase;

/** Vertical separators stretch to fill their flex container and cannot carry a label. */
export type SeparatorVerticalProps = {
	orientation: "vertical";
	children?: never;
} & SeparatorBase;

export type SeparatorProps = SeparatorHorizontalProps | SeparatorVerticalProps;

export function Separator(props: SeparatorProps) {
	const rest = omit(props, "decorative", "orientation", "children", "class");

	const vertical = () => props.orientation === "vertical";
	const decorative = () => props.decorative ?? true;
	const hasLabel = () => !vertical() && props.children !== undefined;

	return (
		<div
			class={[
				"separator",
				vertical() ? "separator-vertical" : "separator-horizontal",
				{ "separator-has-label": hasLabel() },
				props.class,
			]}
			role={decorative() ? "none" : "separator"}
			aria-hidden={decorative() ? "true" : undefined}
			aria-orientation={decorative() ? undefined : vertical() ? "vertical" : "horizontal"}
			{...rest}
		>
			<Show when={hasLabel()}>
				<span class="separator-label">{props.children}</span>
			</Show>
		</div>
	);
}
