import { omit } from "solid-js";
import { type IconProps, Svg } from "./icon";

export type ChevronFacing = "right" | "down";

export type ChevronProps = {
	expanded?: boolean;
	/** Which way the chevron points. Default: "right" */
	facing?: ChevronFacing;
} & IconProps;

export function Chevron(props: ChevronProps) {
	const rest = omit(props, "expanded", "facing", "size", "class");

	return (
		<Svg
			class={["chevron", props.facing === "down" && "chevron-down", props.expanded && "active", props.class]}
			size={props.size ?? "1em"}
			{...rest}
		>
			<path d="m9 18 6-6-6-6" />
		</Svg>
	);
}
