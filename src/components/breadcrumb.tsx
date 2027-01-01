import { createMemo, For, omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { IconChevronRight } from "./icon";

export type BreadcrumbItem = {
	label: JSX.Element;
	href?: string;
};

export type BreadcrumbProps = {
	items: BreadcrumbItem[];
	/** Accessible name for the nav landmark (default "Breadcrumb") */
	label?: string;
} & JSX.HTMLAttributes<HTMLElement>;

export function Breadcrumb(props: BreadcrumbProps) {
	const rest = omit(props, "items", "label", "class");

	// Read once: an inline `items={[…]}` is a getter, so each read would rebuild any JSX labels.
	const items = createMemo(() => props.items);

	return (
		<nav class={["breadcrumb", props.class]} aria-label={props.label ?? "Breadcrumb"} {...rest}>
			<ol class="breadcrumb-list">
				<For each={items()}>
					{(item, index) => {
						const last = () => index() === items().length - 1;
						return (
							<li class="breadcrumb-item">
								<Show when={index() > 0}>
									<IconChevronRight class="breadcrumb-separator" size={12} />
								</Show>
								<Show
									when={item.href !== undefined}
									fallback={
										<span class="breadcrumb-current" aria-current={last() ? "page" : undefined}>
											{item.label}
										</span>
									}
								>
									<a class="breadcrumb-link" href={item.href} aria-current={last() ? "page" : undefined}>
										{item.label}
									</a>
								</Show>
							</li>
						);
					}}
				</For>
			</ol>
		</nav>
	);
}
