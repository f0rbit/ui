import { createUniqueId, type JSX, Show, splitProps } from "solid-js";

export type ProgressTone = "accent" | "success" | "warning" | "error" | "info" | "neutral";

export type ProgressValue = {
	max: number;
	fraction: number;
	now: number;
	text: string;
};

export function clamp(n: number, lo: number, hi: number): number {
	return Math.min(Math.max(n, lo), hi);
}

export function progressValue(value: number, max?: number): ProgressValue {
	const resolvedMax = max !== undefined && max > 0 ? max : 1;
	const fraction = Number.isFinite(value) ? clamp(value / resolvedMax, 0, 1) : 0;
	return {
		max: resolvedMax,
		fraction,
		now: clamp(value, 0, resolvedMax),
		text: max !== undefined ? `${String(value)} of ${String(max)}` : `${String(Math.round(fraction * 100))}%`,
	};
}

export type MeterTone = "success" | "warning" | "error";

export type MeterBounds = {
	min: number;
	max: number;
	low?: number;
	high?: number;
	optimum?: number;
	value: number;
};

export function meterTone(bounds: MeterBounds): MeterTone {
	const low = clamp(bounds.low ?? bounds.min, bounds.min, bounds.max);
	const high = clamp(bounds.high ?? bounds.max, low, bounds.max);
	const optimum = clamp(bounds.optimum ?? (bounds.min + bounds.max) / 2, bounds.min, bounds.max);
	const value = clamp(bounds.value, bounds.min, bounds.max);
	if (optimum < low) {
		if (value <= low) return "success";
		return value <= high ? "warning" : "error";
	}
	if (optimum > high) {
		if (value >= high) return "success";
		return value >= low ? "warning" : "error";
	}
	return value >= low && value <= high ? "success" : "warning";
}

type ProgressDeterminateProps = {
	value: number;
	max?: number;
	indeterminate?: undefined;
};

type ProgressIndeterminateProps = {
	value?: undefined;
	max?: undefined;
	indeterminate: true;
};

export type ProgressProps = {
	/** Fill colour; defaults to accent */
	tone?: ProgressTone;
	/** Accessible name, shown above the bar unless hideLabel is set */
	label: string;
	/** Text shown in the value column instead of the derived value */
	valueText?: string;
	/** Hide the header row and name the bar via aria-label, for table cells */
	hideLabel?: boolean;
} & (ProgressDeterminateProps | ProgressIndeterminateProps) &
	Omit<JSX.HTMLAttributes<HTMLDivElement>, "children">;

export function Progress(props: ProgressProps) {
	const [local, rest] = splitProps(props, [
		"value",
		"max",
		"indeterminate",
		"tone",
		"label",
		"valueText",
		"hideLabel",
		"class",
	]);

	const labelId = createUniqueId();
	const indeterminate = () => local.indeterminate === true;
	const value = () => progressValue(local.value ?? 0, local.max);

	const classes = () => {
		const parts = ["progress"];
		if (indeterminate()) parts.push("progress-indeterminate");
		if (local.tone) parts.push(`progress-${local.tone}`);
		if (local.class) parts.push(local.class);
		return parts.join(" ");
	};

	const display = () => (indeterminate() ? (local.valueText ?? "") : (local.valueText ?? value().text));

	const fill = () =>
		indeterminate() ? undefined : { "--progress-value": `${String(Math.round(value().fraction * 100))}%` };

	return (
		<div class={classes()} {...rest}>
			<Show when={!local.hideLabel}>
				<div class="progress-head">
					<span id={labelId} class="progress-label">
						{local.label}
					</span>
					<span class="progress-value">{display()}</span>
				</div>
			</Show>
			<div
				class="progress-track"
				role="progressbar"
				aria-labelledby={local.hideLabel ? undefined : labelId}
				aria-label={local.hideLabel ? local.label : undefined}
				aria-valuemin={indeterminate() ? undefined : 0}
				aria-valuemax={indeterminate() ? undefined : value().max}
				aria-valuenow={indeterminate() ? undefined : value().now}
				aria-valuetext={local.valueText}
			>
				<div class="progress-fill" style={fill()} />
			</div>
		</div>
	);
}

export type MeterProps = {
	/** Current value, clamped into [min, max] */
	value: number;
	/** Lower bound (default 0) */
	min?: number;
	/** Upper bound (default 1) */
	max?: number;
	/** Upper bound of the low region */
	low?: number;
	/** Lower bound of the high region */
	high?: number;
	/** The optimal value; defaults to the range midpoint */
	optimum?: number;
	/** Accessible name, shown above the bar unless hideLabel is set */
	label: string;
	/** Text shown in the value column instead of the derived value */
	valueText?: string;
	/** Hide the header row and name the bar via aria-label, for table cells */
	hideLabel?: boolean;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "children">;

export function Meter(props: MeterProps) {
	const [local, rest] = splitProps(props, [
		"value",
		"min",
		"max",
		"low",
		"high",
		"optimum",
		"label",
		"valueText",
		"hideLabel",
		"class",
	]);

	const labelId = createUniqueId();
	const bounds = () => {
		const min = local.min ?? 0;
		const max = local.max ?? 1;
		return { min, max };
	};
	const tone = () =>
		meterTone({
			min: bounds().min,
			max: bounds().max,
			low: local.low,
			high: local.high,
			optimum: local.optimum,
			value: local.value,
		});
	const value = () => {
		const clamped = clamp(local.value, bounds().min, bounds().max);
		return progressValue(clamped - bounds().min, bounds().max - bounds().min);
	};
	const now = () => value().now + bounds().min;

	const classes = () => {
		const parts = ["progress", "meter"];
		parts.push(`progress-${tone()}`);
		if (local.class) parts.push(local.class);
		return parts.join(" ");
	};

	const display = () => local.valueText ?? value().text;

	return (
		<div class={classes()} {...rest}>
			<Show when={!local.hideLabel}>
				<div class="progress-head">
					<span id={labelId} class="progress-label">
						{local.label}
					</span>
					<span class="progress-value">{display()}</span>
				</div>
			</Show>
			<div
				class="progress-track"
				role="meter"
				aria-labelledby={local.hideLabel ? undefined : labelId}
				aria-label={local.hideLabel ? local.label : undefined}
				aria-valuemin={bounds().min}
				aria-valuemax={bounds().max}
				aria-valuenow={now()}
				aria-valuetext={local.valueText}
			>
				<div class="progress-fill" style={{ "--progress-value": `${String(Math.round(value().fraction * 100))}%` }} />
			</div>
		</div>
	);
}
