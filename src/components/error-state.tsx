import { Show, createUniqueId, omit } from "solid-js";
import { dynamic, type JSX } from "@solidjs/web";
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
	const rest = omit(props, "title", "code", "description", "actions", "align", "level", "class");
	const headingId = `error-state-${createUniqueId()}`;
	const code = slot(() => props.code);
	const description = slot(() => props.description);
	const actions = slot(() => props.actions);
	const Heading = dynamic(() => (props.level === 2 ? "h2" : "h1"));

	return (
		<section
			class={["error-state", props.align === "center" && "error-state-center", props.class]}
			aria-labelledby={headingId}
			{...rest}
		>
			<Show when={code.filled()}>
				<p class="error-state-code">{code()}</p>
			</Show>
			<Heading id={headingId} class="error-state-title">
				{props.title}
			</Heading>
			<Show when={description.filled()}>
				<p class="error-state-description">{description()}</p>
			</Show>
			<Show when={actions.filled()}>
				<div class="error-state-actions">{actions()}</div>
			</Show>
		</section>
	);
}
