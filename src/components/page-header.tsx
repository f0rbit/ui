import { type JSX, Show, splitProps } from "solid-js";
import { Dynamic } from "solid-js/web";
import { slot } from "./slot";

export type PageHeaderActionsAlign = "end" | "center" | "start";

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
	/**
	 * Vertical alignment of `actions` against the title block. `end` (default) sits them on the
	 * bottom line (beside the description); `center` lines them up with the title row; `start` tops them.
	 */
	actionsAlign?: PageHeaderActionsAlign;
} & Omit<JSX.HTMLAttributes<HTMLElement>, "title">;

export function PageHeader(props: PageHeaderProps) {
	const [local, rest] = splitProps(props, [
		"title",
		"description",
		"meta",
		"actions",
		"breadcrumb",
		"level",
		"actionsAlign",
		"class",
	]);
	const breadcrumb = slot(() => local.breadcrumb);
	const meta = slot(() => local.meta);
	const description = slot(() => local.description);
	const actions = slot(() => local.actions);
	const align = () => local.actionsAlign ?? "end";
	const rowClass = () => (align() === "start" ? "page-header-row page-header-row-start" : "page-header-row");

	return (
		<header class={`page-header ${local.class ?? ""}`.trim()} {...rest}>
			<Show when={breadcrumb.filled()}>
				<div class="page-header-breadcrumb">{breadcrumb()}</div>
			</Show>
			<div class={rowClass()}>
				<div class="page-header-text">
					<div class="page-header-heading">
						<Dynamic component={local.level === 2 ? "h2" : "h1"} class="page-header-title">
							{local.title}
						</Dynamic>
						<Show when={meta.filled()}>
							<div class="page-header-meta">{meta()}</div>
						</Show>
						<Show when={align() === "center" && actions.filled()}>
							<div class="page-header-actions page-header-actions-inline">{actions()}</div>
						</Show>
					</div>
					<Show when={description.filled()}>
						<p class="page-header-description">{description()}</p>
					</Show>
				</div>
				<Show when={align() !== "center" && actions.filled()}>
					<div class="page-header-actions">{actions()}</div>
				</Show>
			</div>
		</header>
	);
}
