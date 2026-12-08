import { type JSX, Show, children, createUniqueId, splitProps } from "solid-js";
import { Dynamic } from "solid-js/web";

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

const isPresent = (node: unknown) =>
	node !== null && node !== undefined && node !== false && node !== true && node !== "";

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
	const body = children(() => local.children);
	const isEmpty = () => !body.toArray().some(isPresent);
	const hasHeader = () => Boolean(local.title) || Boolean(local.description) || Boolean(local.actions);

	return (
		<Show when={!(local.hideWhenEmpty && isEmpty())}>
			<section
				class={`section ${local.class ?? ""}`.trim()}
				aria-labelledby={local.title ? headingId : undefined}
				{...rest}
			>
				<Show when={hasHeader()}>
					<div class="section-header">
						<div class="section-heading">
							<Show when={local.title}>
								<Dynamic component={headingTags[local.level ?? 2]} id={headingId} class="section-heading-title">
									{local.title}
								</Dynamic>
							</Show>
							<Show when={local.description}>
								<p class="section-subtitle">{local.description}</p>
							</Show>
						</div>
						<Show when={local.actions}>
							<div class="section-actions">{local.actions}</div>
						</Show>
					</div>
				</Show>
				<Show
					when={!isEmpty()}
					fallback={<Show when={local.empty}>{<div class="section-empty">{local.empty}</div>}</Show>}
				>
					<div class="section-body">{body()}</div>
				</Show>
			</section>
		</Show>
	);
}
