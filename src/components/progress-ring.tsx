import { omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { progressValue, type ProgressTone } from "./progress";
import { slot } from "./slot";

export type ProgressRingTone = ProgressTone;

export type ProgressRingProps = {
	/** Progress, 0..max */
	value: number;
	/** Upper bound (default 1, so value is a fraction) */
	max?: number;
	/** Diameter in px (default 18) */
	size?: number;
	/** Arc colour; defaults to muted, switching to success when complete */
	tone?: ProgressRingTone;
	/** Accessible name */
	label: string;
	/** Optional centre content (e.g. a percentage); only legible at larger sizes */
	children?: JSX.Element;
} & Omit<JSX.HTMLAttributes<HTMLSpanElement>, "children">;

export function ProgressRing(props: ProgressRingProps) {
	const rest = omit(props, "value", "max", "size", "tone", "label", "children", "class", "style");

	const centre = slot(() => props.children);
	const value = () => progressValue(props.value, props.max);
	const fraction = () => value().fraction;
	const size = () => props.size ?? 18;
	const stroke = () => Math.max(2, size() * 0.125);
	const radius = () => (size() - stroke()) / 2;
	const circumference = () => 2 * Math.PI * radius();

	const classes = () => [
		"progress-ring",
		props.tone && `progress-ring-${props.tone}`,
		!props.tone && fraction() >= 1 && "progress-ring-success",
		props.class,
	];

	const style = (): JSX.CSSProperties => {
		const px = `${String(size())}px`;
		const own = { width: px, height: px };
		// props.style may be a string or `false` in 2.0; merging keeps the object case only.
		return typeof props.style === "object" ? { ...props.style, ...own } : own;
	};

	const valueText = () => value().text;

	return (
		<span
			class={classes()}
			style={style()}
			role="progressbar"
			aria-label={props.label}
			aria-valuemin={0}
			aria-valuemax={value().max}
			aria-valuenow={value().now}
			aria-valuetext={valueText()}
			{...rest}
		>
			<svg class="progress-ring-svg" viewBox={`0 0 ${String(size())} ${String(size())}`} aria-hidden="true">
				<circle
					class="progress-ring-track"
					cx={size() / 2}
					cy={size() / 2}
					r={radius()}
					fill="none"
					stroke-width={stroke()}
				/>
				<circle
					class="progress-ring-arc"
					cx={size() / 2}
					cy={size() / 2}
					r={radius()}
					fill="none"
					stroke-width={stroke()}
					stroke-linecap="round"
					stroke-dasharray={String(circumference())}
					stroke-dashoffset={String(circumference() * (1 - fraction()))}
					visibility={fraction() > 0 ? "visible" : "hidden"}
				/>
			</svg>
			<Show when={centre.filled()}>
				<span class="progress-ring-text" aria-hidden="true">
					{centre()}
				</span>
			</Show>
		</span>
	);
}
