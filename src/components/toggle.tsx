import { omit } from "solid-js";
import type { JSX } from "@solidjs/web";

export type ToggleProps = {
	label?: string;
	description?: string;
	size?: "sm" | "md";
} & Omit<JSX.InputHTMLAttributes<HTMLInputElement>, "type" | "size">;

export function Toggle(props: ToggleProps) {
	const rest = omit(props, "label", "description", "size", "class", "disabled");
	const size = () => props.size ?? "md";

	return (
		<label class={["toggle", { "toggle-sm": size() === "sm", "toggle-disabled": !!props.disabled }, props.class]}>
			<input type="checkbox" class="toggle-input" role="switch" disabled={props.disabled} {...rest} />
			<span class="toggle-track">
				<span class="toggle-knob" />
			</span>
			{(props.label || props.description) && (
				<span class="toggle-content">
					{props.label && <span class="toggle-label">{props.label}</span>}
					{props.description && <span class="toggle-description">{props.description}</span>}
				</span>
			)}
		</label>
	);
}
