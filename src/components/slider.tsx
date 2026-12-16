import { Show, createSignal } from "solid-js";

export type SliderSingleProps = {
	/** Accessible name for the thumb, shown as a visible caption unless hideLabel is set. */
	label: string;
	/** Hide the caption row (head included); `label` stays the accessible name. */
	hideLabel?: boolean;
	value: number;
	onChange: (value: number) => void;
	min?: number;
	max?: number;
	step?: number;
	/** Rendered as the thumb's aria-valuetext. */
	formatValue?: (value: number) => string;
	disabled?: boolean;
	range?: false;
};

export type SliderRangeProps = Omit<SliderSingleProps, "value" | "onChange" | "range"> & {
	range: true;
	value: readonly [number, number];
	onChange: (value: [number, number]) => void;
	/** Smallest distance between the two thumbs. */
	minGap?: number;
};

export type SliderProps = SliderSingleProps | SliderRangeProps;

/**
 * Clamps a pair into min ≤ start ≤ end ≤ max with a minimum gap. A crossed pair
 * collapses onto the lower value (respecting the gap); a pair closer than the
 * gap keeps the start and pushes the end out.
 */
export const clampRange = (
	value: readonly [number, number],
	min: number,
	max: number,
	min_gap = 0,
): [number, number] => {
	const gap = Math.min(Math.max(min_gap, 0), Math.max(0, max - min));
	const [rawStart, rawEnd] = value;
	const start = clamp(rawStart, min, max - gap);
	const end = clamp(rawEnd, min + gap, max);
	if (start > end) return [clamp(end - gap, min, max - gap), end];
	if (end - start < gap) return [start, clamp(start + gap, min + gap, max)];
	return [start, end];
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const percent = (value: number, min: number, max: number) => (max > min ? ((value - min) / (max - min)) * 100 : 0);

export function Slider(props: SliderProps) {
	return props.range === true ? <RangeSlider {...props} /> : <SingleSlider {...props} />;
}

function SingleSlider(props: SliderSingleProps) {
	const min = () => props.min ?? 0;
	const max = () => props.max ?? 100;
	const value = () => clamp(props.value, min(), max());

	return (
		<div class={["slider", "slider-single", { "slider-disabled": props.disabled }]}>
			<Show when={!props.hideLabel}>
				{props.formatValue ? (
					<div class="slider-head">
						<span class="field-caption">{props.label}</span>
						<span class="slider-value">{props.formatValue(value())}</span>
					</div>
				) : (
					<span class="field-caption">{props.label}</span>
				)}
			</Show>
			<input
				type="range"
				class="slider-input"
				min={min()}
				max={max()}
				step={props.step ?? 1}
				value={value()}
				disabled={props.disabled}
				aria-label={props.label}
				aria-valuetext={props.formatValue?.(value())}
				style={{ "--slider-fill": `${String(percent(value(), min(), max()))}%` }}
				onInput={(event) => {
					props.onChange(Number(event.currentTarget.value));
				}}
			/>
		</div>
	);
}

function RangeSlider(props: SliderRangeProps) {
	const min = () => props.min ?? 0;
	const max = () => props.max ?? 100;
	const gap = () => Math.min(props.minGap ?? 0, Math.max(0, max() - min()));
	const values = () => {
		const [start, end] = clampRange(props.value, min(), max(), gap());
		return { start, end };
	};
	// The last grabbed or focused thumb sits on top when the two overlap.
	const [top, setTop] = createSignal<"start" | "end">("end");
	const raise = (is_start: boolean) => () => {
		setTop(is_start ? "start" : "end");
	};

	// Each thumb stops at the other (respecting the gap): they never cross.
	const moveStart = (raw: number) => {
		const { end } = values();
		props.onChange(clampRange([Math.min(raw, end - gap()), end], min(), max(), gap()));
	};
	const moveEnd = (raw: number) => {
		const { start } = values();
		props.onChange(clampRange([start, Math.max(raw, start + gap())], min(), max(), gap()));
	};

	const thumb = (is_start: boolean, value: () => number, on_move: (raw: number) => void) => (
		<input
			type="range"
			class="slider-input"
			min={min()}
			max={max()}
			step={props.step ?? 1}
			value={value()}
			disabled={props.disabled}
			aria-label={is_start ? `${props.label} minimum` : `${props.label} maximum`}
			aria-valuetext={props.formatValue?.(value())}
			style={{ "z-index": top() === (is_start ? "start" : "end") ? "3" : "2" }}
			onPointerDown={raise(is_start)}
			onFocus={raise(is_start)}
			onInput={(event) => {
				on_move(Number(event.currentTarget.value));
			}}
		/>
	);

	return (
		<div class={["slider", "slider-range", { "slider-disabled": props.disabled }]}>
			<Show when={!props.hideLabel}>
				{props.formatValue ? (
					<div class="slider-head">
						<span class="field-caption">{props.label}</span>
						<span class="slider-value">
							{props.formatValue(values().start)}–{props.formatValue(values().end)}
						</span>
					</div>
				) : (
					<span class="field-caption">{props.label}</span>
				)}
			</Show>
			<div
				class="slider-zone"
				style={{
					"--slider-start": `${String(percent(values().start, min(), max()))}%`,
					"--slider-end": `${String(percent(values().end, min(), max()))}%`,
				}}
			>
				{thumb(true, () => values().start, moveStart)}
				{thumb(false, () => values().end, moveEnd)}
			</div>
		</div>
	);
}
