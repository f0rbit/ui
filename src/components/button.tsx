import { type JSX, Show, splitProps } from "solid-js";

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
	style: JSX.CSSProperties | string | undefined,
): JSX.CSSProperties | string | undefined {
	if (!tone) return style;
	const color = toneColors[tone];
	if (typeof style === "string") return `${style};--btn-tone:${color}`;
	return { ...style, "--btn-tone": color };
}

export function Button(props: ButtonProps) {
	const [local, rest] = splitProps(props, [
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
	]);

	const classes = () => {
		const parts = ["btn", variantClasses[local.variant]];
		if (local.tone) parts.push(`btn-tone-${local.tone}`);
		if (local.size && local.size !== "md") parts.push(sizeClasses[local.size]);
		if (local.icon) parts.push("btn-icon");
		if (local.loading) parts.push("btn-loading");
		if (local.class) parts.push(local.class);
		return parts.join(" ");
	};

	return (
		<button
			class={classes()}
			style={toneStyle(local.tone, local.style)}
			aria-label={local.icon ? local.label : undefined}
			aria-busy={local.loading ? "true" : undefined}
			disabled={local.disabled || local.loading}
			{...rest}
			aria-pressed={
				// After {...rest} so `pressed` wins over a raw aria-pressed; when `pressed` is
				// omitted the raw value passes through instead of being clobbered by undefined.
				local.pressed === undefined ? rest["aria-pressed"] : local.pressed ? "true" : "false"
			}
		>
			<span class="btn-label">{local.children}</span>
			<Show when={local.loading}>
				<span class="btn-spinner spinner spinner-sm" aria-hidden="true" />
			</Show>
		</button>
	);
}
