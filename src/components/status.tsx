import { type JSX, splitProps, Show } from "solid-js";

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
	const [local, rest] = splitProps(props, ["state", "variant", "label", "class"]);

	const isDot = () => local.variant === "dot";

	const classes = () => {
		const parts = ["status", stateClasses[local.state]];
		if (isDot()) {
			parts.push("status-variant-dot");
		}
		if (local.class) {
			parts.push(local.class);
		}
		return parts.join(" ");
	};

	const displayLabel = () =>
		local.label === undefined || local.label === "" ? defaultLabels[local.state] : local.label;

	return (
		<span
			class={classes()}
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
