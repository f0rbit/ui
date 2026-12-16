import { createContext, omit, Show, useContext } from "solid-js";
import { type JSX } from "@solidjs/web";
import { slot } from "./slot";

export type StepStatus = "completed" | "current" | "upcoming";

/**
 * Present when Step renders inside a Stepper; `null` (not default-less) so a bare Step
 * degrades to step 1 / vertical layout instead of throwing ContextNotFoundError.
 */
type StepperContextValue = {
	registerStep: () => number;
};

const StepperContext = createContext<StepperContextValue | null>(null);

export type StepperProps = {
	orientation?: "horizontal" | "vertical";
	children: JSX.Element;
} & JSX.HTMLAttributes<HTMLDivElement>;

export type StepProps = {
	title: string;
	description?: string;
	icon?: JSX.Element;
	status?: StepStatus;
	children?: JSX.Element;
	/** Explicit step number (optional, auto-increments if not provided) */
	number?: number;
	/** Explicit orientation (optional, uses context if not provided) */
	orientation?: "horizontal" | "vertical";
} & JSX.HTMLAttributes<HTMLDivElement>;

const statusClasses: Record<StepStatus, string> = {
	completed: "step-completed",
	current: "step-current",
	upcoming: "step-upcoming",
};

function CheckIcon() {
	return (
		<svg
			width="16"
			height="16"
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			<polyline points="13 4 6 12 3 9" />
		</svg>
	);
}

type StepContextValue = {
	orientation: () => "horizontal" | "vertical";
};

const StepContext = createContext<StepContextValue | null>(null);

export function Step(props: StepProps) {
	const rest = omit(props, "title", "description", "icon", "status", "class", "children", "number", "orientation");
	const stepperCtx = useContext(StepperContext);
	const stepCtx = useContext(StepContext);

	// Registered lazily (props are only readable in a tracking scope) but at most once, and from
	// `indicator()` unconditionally, so the counter still advances in render order.
	let auto_number: number | undefined;
	const stepNumber = () => props.number ?? (auto_number ??= stepperCtx?.registerStep() ?? 1);
	const orientation = () => props.orientation ?? stepCtx?.orientation() ?? "vertical";

	const status = () => props.status ?? "upcoming";
	const icon = slot(() => props.icon);
	const body = slot(() => props.children);

	const isVertical = () => orientation() === "vertical";

	const classes = () => ["step", statusClasses[status()], isVertical() && "vertical-connector-item", props.class];

	const indicatorClasses = () => ["step-indicator", isVertical() && "vertical-indicator"];

	const contentClasses = () => ["step-content", isVertical() && "vertical-content"];

	const connectorClasses = () => ["step-connector", isVertical() && "vertical-connector"];

	const indicator = () => {
		const n = stepNumber();
		if (status() === "completed") {
			return <CheckIcon />;
		}
		if (icon.filled()) {
			return icon();
		}
		return n;
	};

	return (
		<div class={classes()} {...rest}>
			<div class={indicatorClasses()}>{indicator()}</div>
			<div class={contentClasses()}>
				<div class="step-title">{props.title}</div>
				<Show when={props.description}>
					<div class="step-description">{props.description}</div>
				</Show>
				<Show when={body.filled()}>
					<div class="step-body">{body()}</div>
				</Show>
			</div>
			<div class={connectorClasses()} />
		</div>
	);
}

export function Stepper(props: StepperProps) {
	const rest = omit(props, "orientation", "class", "children");

	let step_counter = 0;
	const registerStep = () => ++step_counter;

	const orientation = () => props.orientation ?? "horizontal";

	const classes = () => [
		"stepper",
		orientation() === "horizontal" ? "stepper-horizontal" : "stepper-vertical",
		props.class,
	];

	return (
		<StepperContext value={{ registerStep }}>
			<StepContext value={{ orientation }}>
				<div class={classes()} {...rest}>
					{props.children}
				</div>
			</StepContext>
		</StepperContext>
	);
}
