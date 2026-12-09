import { type JSX, Show, createUniqueId, splitProps } from "solid-js";
import { Dynamic } from "solid-js/web";
import { slot } from "./slot";

export type ErrorStateProps = {
	/** The page heading, e.g. "page not found". */
	title: JSX.Element;
	/** A mono code line above the heading, e.g. `404` or `error 401 · unauthorized`. */
	code?: JSX.Element;
	/** A sentence of help; capped at ~44ch so it reads as one short paragraph. */
	description?: JSX.Element;
	/** A way out: buttons or links, at most one primary. */
	actions?: JSX.Element;
	/** `start` (default) left-aligns, like the page around it; `center` centres in the viewport column. */
	align?: "start" | "center";
	/** Heading level: 1 (default) when it is the page's own heading, 2 inside a page that already has one. */
	level?: 1 | 2;
} & Omit<JSX.HTMLAttributes<HTMLElement>, "title">;

/**
 * A page-level state (401, 404, 500, "nothing here yet"): a code line, a prominent heading, a sentence
 * of help and a way out. Use it when the state IS the page; for a quiet placeholder inside a section,
 * use `Empty`.
 */
export function ErrorState(props: ErrorStateProps) {
	const [local, rest] = splitProps(props, ["title", "code", "description", "actions", "align", "level", "class"]);
	const headingId = `error-state-${createUniqueId()}`;
	const code = slot(() => local.code);
	const description = slot(() => local.description);
	const actions = slot(() => local.actions);
	const classes = () =>
		["error-state", local.align === "center" ? "error-state-center" : "", local.class ?? ""].filter(Boolean).join(" ");

	return (
		<section class={classes()} aria-labelledby={headingId} {...rest}>
			<Show when={code.filled()}>
				<p class="error-state-code">{code()}</p>
			</Show>
			<Dynamic component={local.level === 2 ? "h2" : "h1"} id={headingId} class="error-state-title">
				{local.title}
			</Dynamic>
			<Show when={description.filled()}>
				<p class="error-state-description">{description()}</p>
			</Show>
			<Show when={actions.filled()}>
				<div class="error-state-actions">{actions()}</div>
			</Show>
		</section>
	);
}
