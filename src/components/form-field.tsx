import { omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";

export type FormFieldProps = {
	label: string;
	error?: string;
	description?: string;
	required?: boolean;
	children: JSX.Element;
	id?: string;
} & JSX.HTMLAttributes<HTMLDivElement>;

export function FormField(props: FormFieldProps) {
	const rest = omit(props, "label", "error", "description", "required", "children", "id", "class");

	return (
		<div class={["form-field", { "form-field-has-error": !!props.error }, props.class]} {...rest}>
			<label class={["field-caption", "form-field-label"]} for={props.id}>
				{props.label}
				<Show when={props.required}>
					<span class="form-field-required" aria-hidden="true">
						*
					</span>
				</Show>
			</label>
			<Show when={props.description}>
				<span class="form-field-description">{props.description}</span>
			</Show>
			{props.children}
			<Show when={props.error}>
				<span class="form-field-error" role="alert">
					{props.error}
				</span>
			</Show>
		</div>
	);
}
