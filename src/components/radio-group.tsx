import { For, createUniqueId } from "solid-js";

export type RadioOption<T extends string = string> = {
	value: T;
	label: string;
	description?: string;
	disabled?: boolean;
};

export type RadioGroupProps<T extends string = string> = {
	options: readonly RadioOption<T>[];
	/** The controlled selection; undefined selects nothing. */
	value: T | undefined;
	onChange: (value: T) => void;
	/** The group's accessible name, rendered as the legend unless hideLabel (then sr-only). */
	label: string;
	/** Hide the visible legend; `label` stays the accessible name via the (sr-only) legend. */
	hideLabel?: boolean;
	/** The shared form name of the radios; defaults to a generated id. */
	name?: string;
	orientation?: "vertical" | "horizontal";
	disabled?: boolean;
	error?: boolean;
};

export function RadioGroup<T extends string>(props: RadioGroupProps<T>) {
	const fallbackName = `radio-${createUniqueId()}`;
	const name = () => props.name ?? fallbackName;

	return (
		<fieldset
			class={[
				"radio-group",
				{ "radio-group-error": !!props.error, "radio-group-horizontal": props.orientation === "horizontal" },
			]}
		>
			<legend class={props.hideLabel ? "sr-only" : ["field-caption", "radio-group-legend"]}>{props.label}</legend>
			<div class="radio-group-options">
				<For each={props.options}>
					{(option) => (
						<label class={["radio", { "radio-disabled": option.disabled || props.disabled }]}>
							<input
								type="radio"
								class="radio-input"
								name={name()}
								value={option.value}
								checked={props.value === option.value}
								disabled={option.disabled || props.disabled}
								aria-invalid={props.error ? "true" : undefined}
								onChange={() => {
									props.onChange(option.value);
								}}
							/>
							<span class="radio-box" aria-hidden="true">
								<span class="radio-dot" />
							</span>
							<span class="radio-content">
								<span class="radio-label">{option.label}</span>
								{option.description && <span class="radio-description">{option.description}</span>}
							</span>
						</label>
					)}
				</For>
			</div>
		</fieldset>
	);
}
