import { type JSX, Show, createUniqueId, splitProps } from "solid-js";
import { Dynamic } from "solid-js/web";
import { slot } from "./slot";

export type SectionProps = {
	title?: JSX.Element;
	description?: JSX.Element;
	actions?: JSX.Element;
	/** Shown in place of the body when `children` resolve to nothing (null, false, "" or []). */
	empty?: JSX.Element;
	/** Render nothing at all when `children` are empty. */
	hideWhenEmpty?: boolean;
	/** Heading level of the title. Default 2. */
	level?: 2 | 3 | 4;
	children?: JSX.Element;
} & Omit<JSX.HTMLAttributes<HTMLElement>, "title">;

const headingTags = { 2: "h2", 3: "h3", 4: "h4" } as const;

export function Section(props: SectionProps) {
	const [local, rest] = splitProps(props, [
		"title",
		"description",
		"actions",
		"empty",
		"hideWhenEmpty",
		"level",
		"children",
		"class",
	]);
	const headingId = `section-${createUniqueId()}`;
	const title = slot(() => local.title);
	const description = slot(() => local.description);
	const actions = slot(() => local.actions);
	const empty = slot(() => local.empty);
	const body = slot(() => local.children);
	const isEmpty = () => !body.filled();
	const hasHeader = () => title.filled() || description.filled() || actions.filled();

	return (
		<Show when={!(local.hideWhenEmpty && isEmpty())}>
			<section
				class={`section ${local.class ?? ""}`.trim()}
				aria-labelledby={title.filled() ? headingId : undefined}
				{...rest}
			>
				<Show when={hasHeader()}>
					<div class="section-header">
						<div class="section-heading">
							<Show when={title.filled()}>
								<Dynamic component={headingTags[local.level ?? 2]} id={headingId} class="section-heading-title">
									{title()}
								</Dynamic>
							</Show>
							<Show when={description.filled()}>
								<p class="section-subtitle">{description()}</p>
							</Show>
						</div>
						<Show when={actions.filled()}>
							<div class="section-actions">{actions()}</div>
						</Show>
					</div>
				</Show>
				<Show
					when={!isEmpty()}
					fallback={
						<Show when={empty.filled()}>
							<div class="section-empty">{empty()}</div>
						</Show>
					}
				>
					<div class="section-body">{body()}</div>
				</Show>
			</section>
		</Show>
	);
}
