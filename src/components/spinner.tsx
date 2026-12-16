import { omit } from "solid-js";
import type { JSX } from "@solidjs/web";

export type SpinnerSize = "sm" | "md" | "lg";

export type SpinnerProps = {
	size?: SpinnerSize;
} & JSX.HTMLAttributes<HTMLSpanElement>;

const sizeClasses: Record<SpinnerSize, string> = {
	sm: "spinner-sm",
	md: "",
	lg: "spinner-lg",
};

export function Spinner(props: SpinnerProps) {
	const rest = omit(props, "size", "class");
	const size = () => props.size ?? "md";

	return <span class={["spinner", size() !== "md" && sizeClasses[size()], props.class]} {...rest} />;
}
