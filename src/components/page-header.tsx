import { type JSX, Show, splitProps } from "solid-js";
import { Dynamic } from "solid-js/web";

export type PageHeaderProps = {
	title: JSX.Element;
	description?: JSX.Element;
	/** Inline beside the title, e.g. a status badge. */
	meta?: JSX.Element;
	actions?: JSX.Element;
	/** Rendered above the title, e.g. a `<Breadcrumb>`. */
	breadcrumb?: JSX.Element;
	/** Heading level of the title. Default 1. */
	level?: 1 | 2;
} & Omit<JSX.HTMLAttributes<HTMLElement>, "title">;

export function PageHeader(props: PageHeaderProps) {
	const [local, rest] = splitProps(props, ["title", "description", "meta", "actions", "breadcrumb", "level", "class"]);

	return (
		<header class={`page-header ${local.class ?? ""}`.trim()} {...rest}>
			<Show when={local.breadcrumb}>
				<div class="page-header-breadcrumb">{local.breadcrumb}</div>
			</Show>
			<div class="page-header-row">
				<div class="page-header-text">
					<div class="page-header-heading">
						<Dynamic component={local.level === 2 ? "h2" : "h1"} class="page-header-title">
							{local.title}
						</Dynamic>
						<Show when={local.meta}>
							<div class="page-header-meta">{local.meta}</div>
						</Show>
					</div>
					<Show when={local.description}>
						<p class="page-header-description">{local.description}</p>
					</Show>
				</div>
				<Show when={local.actions}>
					<div class="page-header-actions">{local.actions}</div>
				</Show>
			</div>
		</header>
	);
}
