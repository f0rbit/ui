import { For, type JSX, Match, Show, splitProps, Switch } from "solid-js";
import { Button } from "./button";

export type PaginationItem = number | "ellipsis";

export type PaginationProps = {
	/** Current page, 1-based */
	page: number;
	pageCount: number;
	/** Renders buttons that call this */
	onPageChange?: (page: number) => void;
	/** Renders links instead of buttons (takes precedence over onPageChange) */
	hrefFor?: (page: number) => string;
	/** Pages shown either side of the current one (default 1) */
	siblings?: number;
	/** Accessible name for the nav landmark (default "Pagination") */
	label?: string;
} & JSX.HTMLAttributes<HTMLElement>;

/** First, last, and `siblings` around `page`; gaps of two or more collapse to "ellipsis" */
export function paginationItems(page: number, page_count: number, siblings = 1): PaginationItem[] {
	if (page_count < 1) return [];
	const current = Math.min(Math.max(1, page), page_count);
	const pages = new Set<number>([1, page_count]);
	for (let p = current - siblings; p <= current + siblings; p++) {
		if (p >= 1 && p <= page_count) pages.add(p);
	}
	const sorted = [...pages].toSorted((a, b) => a - b);
	const items: PaginationItem[] = [];
	let previous = 0;
	for (const p of sorted) {
		if (p - previous === 2) items.push(previous + 1);
		else if (p - previous > 2) items.push("ellipsis");
		items.push(p);
		previous = p;
	}
	return items;
}

const ChevronLeft = () => (
	<svg
		width="14"
		height="14"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path d="m15 18-6-6 6-6" />
	</svg>
);

const ChevronRight = () => (
	<svg
		width="14"
		height="14"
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

type PageControlProps = {
	target: number;
	disabled: boolean;
	current?: boolean;
	label: string;
	variant: "secondary" | "ghost";
	hrefFor?: (page: number) => string;
	onPageChange?: (page: number) => void;
	children: JSX.Element;
};

function PageControl(props: PageControlProps) {
	const classes = () => {
		const parts = ["btn", `btn-${props.variant}`, "btn-sm", "pagination-control"];
		if (props.current) parts.push("pagination-current");
		return parts.join(" ");
	};

	return (
		<Switch>
			<Match when={props.hrefFor}>
				{(href_for) => (
					<Show
						when={!props.disabled}
						fallback={
							<span class={classes()} aria-disabled="true" aria-label={props.label}>
								{props.children}
							</span>
						}
					>
						<a
							class={classes()}
							href={href_for()(props.target)}
							aria-label={props.label}
							aria-current={props.current ? "page" : undefined}
						>
							{props.children}
						</a>
					</Show>
				)}
			</Match>
			<Match when={true}>
				<Button
					variant={props.variant}
					size="sm"
					class={props.current ? "pagination-control pagination-current" : "pagination-control"}
					disabled={props.disabled}
					aria-label={props.label}
					aria-current={props.current ? "page" : undefined}
					onClick={() => props.onPageChange?.(props.target)}
				>
					{props.children}
				</Button>
			</Match>
		</Switch>
	);
}

export function Pagination(props: PaginationProps) {
	const [local, rest] = splitProps(props, [
		"page",
		"pageCount",
		"onPageChange",
		"hrefFor",
		"siblings",
		"label",
		"class",
	]);

	const classes = () => (local.class ? `pagination ${local.class}` : "pagination");
	const items = () => paginationItems(local.page, local.pageCount, local.siblings ?? 1);

	return (
		<nav class={classes()} aria-label={local.label ?? "Pagination"} {...rest}>
			<ul class="pagination-list">
				<li>
					<PageControl
						target={local.page - 1}
						disabled={local.page <= 1}
						label="Previous page"
						variant="secondary"
						hrefFor={local.hrefFor}
						onPageChange={local.onPageChange}
					>
						<ChevronLeft />
					</PageControl>
				</li>
				<For each={items()}>
					{(item) => (
						<li>
							<Show
								when={typeof item === "number" ? item : undefined}
								fallback={
									<span class="pagination-ellipsis" aria-hidden="true">
										…
									</span>
								}
							>
								{(p) => (
									<PageControl
										target={p()}
										disabled={false}
										current={p() === local.page}
										label={p() === local.page ? `Page ${String(p())}, current page` : `Page ${String(p())}`}
										variant="ghost"
										hrefFor={local.hrefFor}
										onPageChange={local.onPageChange}
									>
										{p()}
									</PageControl>
								)}
							</Show>
						</li>
					)}
				</For>
				<li>
					<PageControl
						target={local.page + 1}
						disabled={local.page >= local.pageCount}
						label="Next page"
						variant="secondary"
						hrefFor={local.hrefFor}
						onPageChange={local.onPageChange}
					>
						<ChevronRight />
					</PageControl>
				</li>
			</ul>
		</nav>
	);
}
