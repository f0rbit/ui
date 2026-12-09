import { type JSX, Show, splitProps } from "solid-js";
import { slot } from "./slot";

export type ProgressRingTone = "accent" | "success" | "warning" | "error" | "info" | "neutral";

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

function clamp(n: number, lo: number, hi: number): number {
	return Math.min(Math.max(n, lo), hi);
}

export function ProgressRing(props: ProgressRingProps) {
	const [local, rest] = splitProps(props, ["value", "max", "size", "tone", "label", "children", "class", "style"]);

	const centre = slot(() => local.children);
	const max = () => (local.max !== undefined && local.max > 0 ? local.max : 1);
	const fraction = () => (Number.isFinite(local.value) ? clamp(local.value / max(), 0, 1) : 0);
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

	const valueText = () =>
		local.max !== undefined
			? `${String(local.value)} of ${String(local.max)}`
			: `${String(Math.round(fraction() * 100))}%`;

	return (
		<span
			class={classes()}
			style={style()}
			role="progressbar"
			aria-label={local.label}
			aria-valuemin={0}
			aria-valuemax={max()}
			aria-valuenow={clamp(local.value, 0, max())}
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
