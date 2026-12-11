import { splitProps } from "solid-js";
import { type IconProps, Svg } from "./icon";

export type ChevronFacing = "right" | "down";

export type ChevronProps = {
	expanded?: boolean;
	/** Which way the chevron points. Default: "right" */
	facing?: ChevronFacing;
} & IconProps;

export function Chevron(props: ChevronProps) {
	const [local, rest] = splitProps(props, ["expanded", "facing", "size", "class"]);

	const classes = () => {
		const parts = ["chevron"];
		if (local.facing === "down") {
			parts.push("chevron-down");
		}
		if (local.expanded) {
			parts.push("active");
		}
		if (local.class) {
			parts.push(local.class);
		}
		return parts.join(" ");
	};

	return (
		<Svg class={classes()} size={local.size ?? "1em"} {...rest}>
			<path d="m9 18 6-6-6-6" />
		</Svg>
	);
}
