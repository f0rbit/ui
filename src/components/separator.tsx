import { type JSX, Show, splitProps } from "solid-js";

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
	const [local, rest] = splitProps(props, ["decorative", "orientation", "children", "class"]);

	const vertical = () => local.orientation === "vertical";
	const decorative = () => local.decorative ?? true;
	const hasLabel = () => !vertical() && local.children !== undefined;

	const classes = () => {
		const parts = ["separator", vertical() ? "separator-vertical" : "separator-horizontal"];
		if (hasLabel()) parts.push("separator-has-label");
		if (local.class) parts.push(local.class);
		return parts.join(" ");
	};

	return (
		<div
			class={classes()}
			role={decorative() ? "none" : "separator"}
			aria-hidden={decorative() ? "true" : undefined}
			aria-orientation={decorative() ? undefined : vertical() ? "vertical" : "horizontal"}
			{...rest}
		>
			<Show when={hasLabel()}>
				<span class="separator-label">{local.children}</span>
			</Show>
		</div>
	);
}
