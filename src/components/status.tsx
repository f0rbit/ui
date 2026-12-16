import { omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";

export type StatusState = "active" | "inactive" | "error" | "pending";
export type StatusVariant = "pill" | "dot";

export type StatusProps = {
	state: StatusState;
	/** `pill` is the default label + chrome; `dot` is the bare dot, `role="img"` with the state as its label. */
	variant?: StatusVariant;
	label?: string;
} & JSX.HTMLAttributes<HTMLSpanElement>;

const stateClasses: Record<StatusState, string> = {
	active: "status-active",
	inactive: "status-inactive",
	error: "status-error",
	pending: "status-pending",
};

const defaultLabels: Record<StatusState, string> = {
	active: "Active",
	inactive: "Inactive",
	error: "Error",
	pending: "Pending",
};

export function Status(props: StatusProps) {
	const rest = omit(props, "state", "variant", "label", "class");

	const isDot = () => props.variant === "dot";

	const displayLabel = () =>
		props.label === undefined || props.label === "" ? defaultLabels[props.state] : props.label;

	return (
		<span
			class={["status", stateClasses[props.state], { "status-variant-dot": isDot() }, props.class]}
			role={isDot() ? "img" : undefined}
			aria-label={isDot() ? displayLabel() : undefined}
			{...rest}
		>
			<span class="status-dot" />
			<Show when={!isDot()}>
				<span>{displayLabel()}</span>
			</Show>
		</span>
	);
}
