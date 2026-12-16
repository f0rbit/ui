import type { JSX } from "@solidjs/web";
import { Show, createSignal, omit } from "solid-js";
import { Button } from "./button";
import { IconMinus, IconPlus } from "./icon";

export type NumberInputProps = {
	/** Accessible name for the spinbutton, shown as a visible caption unless hideLabel is set. */
	label: string;
	/** Hide the visible caption; `label` stays the accessible name. */
	hideLabel?: boolean;
	/** Controlled value; null renders an empty field. */
	value: number | null;
	onChange: (value: number | null) => void;
	min?: number;
	max?: number;
	step?: number;
	/** Formats the committed value for display. Default: Intl.NumberFormat. */
	format?: (value: number) => string;
	/** Parses typed text on commit; return null for garbage (the edit then reverts). Empty or whitespace-only commits null. Default: Number(). */
	parse?: (text: string) => number | null;
	error?: boolean;
} & Omit<JSX.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "min" | "max" | "step">;

type StepBounds = { min: number; max: number; step: number };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Decimal places in the step, so grid arithmetic can undo float error (0.2 + 0.1 → 0.3). */
const decimalsOf = (step: number) => {
	const text = String(step);
	const dot = text.indexOf(".");
	return dot === -1 ? 0 : text.length - dot - 1;
};

const gridIndex = (value: number, bounds: StepBounds) => Math.round((value - bounds.min) / bounds.step);

const fromIndex = (index: number, bounds: StepBounds) => {
	const snapped = Number((bounds.min + index * bounds.step).toFixed(decimalsOf(bounds.step)));
	return clamp(snapped, bounds.min, bounds.max);
};

/**
 * Pure stepper: `steps` is ±1 (arrows) or ±10 (PageUp/PageDown). A null value steps toward the
 * near end (up → min, down → max). Returns null when the bounds are inverted.
 */
export const stepValue = (value: number | null, steps: number, bounds: StepBounds): number | null => {
	if (bounds.min > bounds.max) return null;
	const stepped = { ...bounds, step: Math.abs(bounds.step) || 1 };
	if (value === null) return steps > 0 ? stepped.min : stepped.max;
	return fromIndex(gridIndex(value, stepped) + steps, stepped);
};

/** Pure commit: clamps onto the bounds, then snaps to the nearest step-grid value. */
export const snapValue = (value: number, bounds: StepBounds): number | null => {
	if (bounds.min > bounds.max || !Number.isFinite(value)) return null;
	return fromIndex(gridIndex(value, bounds), bounds);
};

const defaultFormat = (value: number) => new Intl.NumberFormat().format(value);

const defaultParse = (text: string): number | null => {
	const trimmed = text.trim();
	if (trimmed === "") return null;
	const parsed = Number(trimmed);
	return Number.isFinite(parsed) ? parsed : null;
};

const arrowSteps = new Map<string, number>([
	["ArrowUp", 1],
	["ArrowDown", -1],
	["PageUp", 10],
	["PageDown", -10],
]);

export function NumberInput(props: NumberInputProps) {
	const rest = omit(
		props,
		"label",
		"hideLabel",
		"value",
		"onChange",
		"min",
		"max",
		"step",
		"format",
		"parse",
		"error",
		"disabled",
		"class",
	);
	const min = () => props.min ?? 0;
	const max = () => props.max ?? 100;
	const step = () => props.step ?? 1;
	const bounds = () => ({ min: min(), max: max(), step: step() });
	const format = () => props.format ?? defaultFormat;
	const parse = () => props.parse ?? defaultParse;

	const value = () => (props.value === null ? null : clamp(props.value, min(), max()));

	// null while the field is being edited; typing garbage reverts by just clearing it.
	const [draft, setDraft] = createSignal<string | null>(null);

	const display = () => {
		const text = draft();
		if (text !== null) return text;
		const current = value();
		return current === null ? "" : format()(current);
	};

	const valuetext = () => {
		const current = value();
		return current === null ? undefined : format()(current);
	};

	const commit = () => {
		const text = draft();
		setDraft(null);
		if (text === null) return;
		if (text.trim() === "") {
			// Clearing the field is a null commit; skipping it when already null avoids a redundant change.
			if (props.value !== null) props.onChange(null);
			return;
		}
		const parsed = parse()(text);
		if (parsed === null) return;
		const snapped = snapValue(parsed, bounds());
		if (snapped === null || snapped === value()) return;
		props.onChange(snapped);
	};

	const stepTo = (steps: number) => {
		const text = draft();
		const base = text === null ? value() : parse()(text);
		const next = stepValue(base, steps, bounds());
		if (next === null) return;
		setDraft(null);
		props.onChange(next);
	};

	const handleKeyDown: JSX.EventHandler<HTMLInputElement, KeyboardEvent> = (event) => {
		if (event.key === "Enter") {
			event.preventDefault();
			commit();
			return;
		}
		if (event.key === "Home" || event.key === "End") {
			event.preventDefault();
			if (min() > max()) return;
			setDraft(null);
			const bound = event.key === "Home" ? min() : max();
			if (value() !== bound) props.onChange(bound);
			return;
		}
		const steps = arrowSteps.get(event.key);
		if (steps !== undefined) {
			event.preventDefault();
			stepTo(steps);
		}
	};

	const nextDown = () => stepValue(value(), -1, bounds());
	const nextUp = () => stepValue(value(), 1, bounds());
	const downDisabled = () => props.disabled === true || nextDown() === null || nextDown() === value();
	const upDisabled = () => props.disabled === true || nextUp() === null || nextUp() === value();

	return (
		<span class={["number-input", props.class]}>
			<Show when={!props.hideLabel}>
				<span class="field-caption">{props.label}</span>
			</Show>
			<span class={["number-input-box", { "number-input-error": props.error === true }]}>
				<input
					type="text"
					inputmode="decimal"
					role="spinbutton"
					class="number-input-field"
					aria-label={props.label}
					aria-valuenow={value() ?? undefined}
					aria-valuemin={min()}
					aria-valuemax={max()}
					aria-valuetext={valuetext()}
					aria-invalid={props.error ? "true" : undefined}
					disabled={props.disabled}
					{...rest}
					value={display()}
					onInput={(event) => setDraft(event.currentTarget.value)}
					onKeyDown={handleKeyDown}
					onBlur={() => {
						commit();
					}}
				/>
				<span class="number-input-steppers">
					<Button
						variant="ghost"
						icon
						label="Decrease"
						tabindex={-1}
						disabled={downDisabled()}
						onClick={() => {
							stepTo(-1);
						}}
					>
						<IconMinus />
					</Button>
					<Button
						variant="ghost"
						icon
						label="Increase"
						tabindex={-1}
						disabled={upDisabled()}
						onClick={() => {
							stepTo(1);
						}}
					>
						<IconPlus />
					</Button>
				</span>
			</span>
		</span>
	);
}
