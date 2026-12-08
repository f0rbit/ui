import { type JSX, splitProps } from "solid-js";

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
	const [local, rest] = splitProps(props, ["variant", "interactive", "class", "children"]);

	const classes = () => {
		const parts = ["card", `card-${local.variant ?? "outline"}`];
		if (local.interactive) {
			parts.push("card-interactive");
		}
		if (local.class) {
			parts.push(local.class);
		}
		return parts.join(" ");
	};

	return (
		<div class={classes()} {...rest}>
			{local.children}
		</div>
	);
}

export function CardHeader(props: CardHeaderProps) {
	const [local, rest] = splitProps(props, ["class", "children"]);

	return (
		<div class={`card-header ${local.class ?? ""}`.trim()} {...rest}>
			{local.children}
		</div>
	);
}

export function CardTitle(props: CardTitleProps) {
	const [local, rest] = splitProps(props, ["class", "children"]);

	return (
		<h3 class={`card-title ${local.class ?? ""}`.trim()} {...rest}>
			{local.children}
		</h3>
	);
}

export function CardDescription(props: CardDescriptionProps) {
	const [local, rest] = splitProps(props, ["class", "children"]);

	return (
		<p class={`card-description ${local.class ?? ""}`.trim()} {...rest}>
			{local.children}
		</p>
	);
}

export function CardContent(props: CardContentProps) {
	const [local, rest] = splitProps(props, ["class", "children"]);

	return (
		<div class={`card-content ${local.class ?? ""}`.trim()} {...rest}>
			{local.children}
		</div>
	);
}

export function CardFooter(props: CardFooterProps) {
	const [local, rest] = splitProps(props, ["class", "children"]);

	return (
		<div class={`card-footer ${local.class ?? ""}`.trim()} {...rest}>
			{local.children}
		</div>
	);
}
