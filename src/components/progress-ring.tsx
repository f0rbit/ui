import { type JSX, Show, splitProps } from "solid-js";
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
	const [local, rest] = splitProps(props, ["value", "max", "size", "tone", "label", "children", "class", "style"]);

	const centre = slot(() => local.children);
	const value = () => progressValue(local.value, local.max);
	const fraction = () => value().fraction;
	const size = () => local.size ?? 18;
	const stroke = () => Math.max(2, size() * 0.125);
	const radius = () => (size() - stroke()) / 2;
	const circumference = () => 2 * Math.PI * radius();

	const classes = () => {
		const parts = ["progress-ring"];
		if (local.tone) parts.push(`progress-ring-${local.tone}`);
		else if (fraction() >= 1) parts.push("progress-ring-success");
		if (local.class) parts.push(local.class);
		return parts.join(" ");
	};

	const style = (): JSX.CSSProperties => {
		const px = `${String(size())}px`;
		const own = { width: px, height: px };
		return typeof local.style === "object" ? { ...local.style, ...own } : own;
	};

	const valueText = () => value().text;

	return (
		<span
			class={classes()}
			style={style()}
			role="progressbar"
			aria-label={local.label}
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
