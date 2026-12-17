import { Show, omit } from "solid-js";
import { dynamic, type JSX } from "@solidjs/web";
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
	const rest = omit(props, "title", "description", "meta", "actions", "breadcrumb", "level", "actionsAlign", "class");
	const breadcrumb = slot(() => props.breadcrumb);
	const meta = slot(() => props.meta);
	const description = slot(() => props.description);
	const actions = slot(() => props.actions);
	const Heading = dynamic(() => (props.level === 2 ? "h2" : "h1"));
	const align = () => props.actionsAlign ?? "end";
	const rowClass = () => (align() === "start" ? "page-header-row page-header-row-start" : "page-header-row");

	return (
		<header class={["page-header", props.class]} {...rest}>
			<Show when={breadcrumb.filled()}>
				<div class="page-header-breadcrumb">{breadcrumb()}</div>
			</Show>
			<div class={rowClass()}>
				<div class="page-header-text">
					<div class="page-header-heading">
						<Heading class="page-header-title">{props.title}</Heading>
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
