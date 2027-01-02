import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { IconCheck } from "./icon";

export type CheckboxProps = {
	label?: string;
	description?: string;
	indeterminate?: boolean;
} & Omit<JSX.InputHTMLAttributes<HTMLInputElement>, "type">;

export function Checkbox(props: CheckboxProps) {
	const rest = omit(props, "label", "description", "indeterminate", "class", "disabled", "id");

	const classes = () => ["checkbox", { "checkbox-disabled": !!props.disabled }, props.class];

	const inputId = () =>
		props.id ?? (props.label ? `checkbox-${props.label.toLowerCase().replace(/\s+/g, "-")}` : undefined);

	return (
		<label class={classes()}>
			<input
				prop:indeterminate={!!props.indeterminate}
				type="checkbox"
				class="checkbox-input"
				id={inputId()}
				disabled={props.disabled}
				{...rest}
			/>
			<span class="checkbox-box" aria-hidden="true">
				<IconCheck class="checkbox-check" stroke-width="4" />
				<span class="checkbox-indeterminate" />
			</span>
			{(props.label || props.description) && (
				<span class="checkbox-content">
					{props.label && <span class="checkbox-label">{props.label}</span>}
					{props.description && <span class="checkbox-description">{props.description}</span>}
				</span>
			)}
		</label>
	);
}
