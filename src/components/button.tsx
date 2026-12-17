import { Show, omit } from "solid-js";
import type { JSX } from "@solidjs/web";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonTone = "accent" | "info" | "success" | "warning" | "error";
export type ButtonSize = "sm" | "md" | "lg";

export type ButtonProps = {
	variant: ButtonVariant;
	tone?: ButtonTone;
	size?: ButtonSize;
	icon?: boolean;
	label?: string;
	loading?: boolean;
	/** Toggle-button state; renders aria-pressed and the pressed look. */
	pressed?: boolean;
} & JSX.ButtonHTMLAttributes<HTMLButtonElement>;

const variantClasses: Record<ButtonVariant, string> = {
	primary: "btn-primary",
	secondary: "btn-secondary",
	ghost: "btn-ghost",
};

const sizeClasses: Record<ButtonSize, string> = {
	sm: "btn-sm",
	md: "",
	lg: "btn-lg",
};

const toneColors: Record<ButtonTone, string> = {
	accent: "var(--accent)",
	info: "var(--info-fg)",
	success: "var(--success-fg)",
	warning: "var(--warning-fg)",
	error: "var(--error-fg)",
};

function toneStyle(
	tone: ButtonTone | undefined,
	style: JSX.CSSProperties | string | undefined | false,
): JSX.CSSProperties | string | undefined {
	if (!tone) return style || undefined;
	const color = toneColors[tone];
	if (typeof style === "string") return `${style};--btn-tone:${color}`;
	return { ...style, "--btn-tone": color };
}

export function Button(props: ButtonProps) {
	const rest = omit(
		props,
		"variant",
		"tone",
		"size",
		"icon",
		"label",
		"loading",
		"pressed",
		"class",
		"style",
		"disabled",
		"children",
	);

	return (
		<button
			class={[
				"btn",
				variantClasses[props.variant],
				props.tone && `btn-tone-${props.tone}`,
				props.size && props.size !== "md" ? sizeClasses[props.size] : undefined,
				props.icon && "btn-icon",
				props.loading && "btn-loading",
				props.class,
			]}
			style={toneStyle(props.tone, props.style)}
			aria-label={props.icon ? props.label : undefined}
			aria-busy={props.loading ? "true" : undefined}
			disabled={props.disabled || props.loading}
			{...rest}
			aria-pressed={
				// After {...rest} so `pressed` wins over a raw aria-pressed; when `pressed` is
				// omitted the raw value passes through instead of being clobbered by undefined.
				props.pressed === undefined ? rest["aria-pressed"] : props.pressed ? "true" : "false"
			}
		>
			<span class="btn-label">{props.children}</span>
			<Show when={props.loading}>
				<span class="btn-spinner spinner spinner-sm" aria-hidden="true" />
			</Show>
		</button>
	);
}
