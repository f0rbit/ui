import { For, type JSX, Show, splitProps } from "solid-js";

export type BreadcrumbItem = {
	label: JSX.Element;
	href?: string;
};

export type BreadcrumbProps = {
	items: BreadcrumbItem[];
	/** Accessible name for the nav landmark (default "Breadcrumb") */
	label?: string;
} & JSX.HTMLAttributes<HTMLElement>;

const ChevronRight = () => (
	<svg
		class="breadcrumb-separator"
		width="12"
		height="12"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path d="m9 18 6-6-6-6" />
	</svg>
);

export function Breadcrumb(props: BreadcrumbProps) {
	const [local, rest] = splitProps(props, ["items", "label", "class"]);

	const classes = () => (local.class ? `breadcrumb ${local.class}` : "breadcrumb");

	return (
		<nav class={classes()} aria-label={local.label ?? "Breadcrumb"} {...rest}>
			<ol class="breadcrumb-list">
				<For each={local.items}>
					{(item, index) => {
						const last = () => index() === local.items.length - 1;
						return (
							<li class="breadcrumb-item">
								<Show when={index() > 0}>
									<ChevronRight />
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
