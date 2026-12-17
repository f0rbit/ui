import { omit } from "solid-js";
import type { JSX } from "@solidjs/web";

export type CardVariant = "outline" | "elevated";

export type CardProps = {
	/** `outline` (default): border-first, no fill or shadow at rest. `elevated`: filled with a shadow. */
	variant?: CardVariant;
	interactive?: boolean;
} & JSX.HTMLAttributes<HTMLDivElement>;

export type CardHeaderProps = JSX.HTMLAttributes<HTMLDivElement>;
export type CardTitleProps = JSX.HTMLAttributes<HTMLHeadingElement>;
export type CardDescriptionProps = JSX.HTMLAttributes<HTMLParagraphElement>;
export type CardContentProps = JSX.HTMLAttributes<HTMLDivElement>;
export type CardFooterProps = JSX.HTMLAttributes<HTMLDivElement>;

export function Card(props: CardProps) {
	const rest = omit(props, "variant", "interactive", "class", "children");

	return (
		<div
			class={["card", `card-${props.variant ?? "outline"}`, props.interactive && "card-interactive", props.class]}
			{...rest}
		>
			{props.children}
		</div>
	);
}

export function CardHeader(props: CardHeaderProps) {
	const rest = omit(props, "class", "children");

	return (
		<div class={["card-header", props.class]} {...rest}>
			{props.children}
		</div>
	);
}

export function CardTitle(props: CardTitleProps) {
	const rest = omit(props, "class", "children");

	return (
		<h3 class={["card-title", props.class]} {...rest}>
			{props.children}
		</h3>
	);
}

export function CardDescription(props: CardDescriptionProps) {
	const rest = omit(props, "class", "children");

	return (
		<p class={["card-description", props.class]} {...rest}>
			{props.children}
		</p>
	);
}

export function CardContent(props: CardContentProps) {
	const rest = omit(props, "class", "children");

	return (
		<div class={["card-content", props.class]} {...rest}>
			{props.children}
		</div>
	);
}

export function CardFooter(props: CardFooterProps) {
	const rest = omit(props, "class", "children");

	return (
		<div class={["card-footer", props.class]} {...rest}>
			{props.children}
		</div>
	);
}
