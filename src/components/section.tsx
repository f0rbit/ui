import { Show, createUniqueId, omit } from "solid-js";
import { dynamic, type JSX } from "@solidjs/web";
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
	const rest = omit(props, "title", "description", "actions", "empty", "hideWhenEmpty", "level", "children", "class");
	const headingId = `section-${createUniqueId()}`;
	const Heading = dynamic(() => headingTags[props.level ?? 2]);
	const title = slot(() => props.title);
	const description = slot(() => props.description);
	const actions = slot(() => props.actions);
	const empty = slot(() => props.empty);
	const body = slot(() => props.children);
	const isEmpty = () => !body.filled();
	const hasHeader = () => title.filled() || description.filled() || actions.filled();

	return (
		<Show when={!(props.hideWhenEmpty && isEmpty())}>
			<section class={["section", props.class]} aria-labelledby={title.filled() ? headingId : undefined} {...rest}>
				<Show when={hasHeader()}>
					<div class="section-header">
						<div class="section-heading">
							<Show when={title.filled()}>
								<Heading id={headingId} class="section-heading-title">
									{title()}
								</Heading>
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
