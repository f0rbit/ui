import { For, Match, Show, Switch, omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./button";
import { IconChevronLeft, IconChevronRight, IconMore } from "./icon";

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
	const classes = () => [
		"btn",
		`btn-${props.variant}`,
		"btn-sm",
		"pagination-control",
		props.current && "pagination-current",
	];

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
	const rest = omit(props, "page", "pageCount", "onPageChange", "hrefFor", "siblings", "label", "class");

	const items = () => paginationItems(props.page, props.pageCount, props.siblings ?? 1);

	return (
		<nav class={["pagination", props.class]} aria-label={props.label ?? "Pagination"} {...rest}>
			<ul class="pagination-list">
				<li>
					<PageControl
						target={props.page - 1}
						disabled={props.page <= 1}
						label="Previous page"
						variant="secondary"
						hrefFor={props.hrefFor}
						onPageChange={props.onPageChange}
					>
						<IconChevronLeft size={14} />
					</PageControl>
				</li>
				<For each={items()}>
					{(item) => (
						<li>
							<Show
								when={typeof item === "number" ? item : undefined}
								fallback={
									<span class="pagination-ellipsis" aria-hidden="true">
										<IconMore size="1em" />
									</span>
								}
							>
								{(p) => (
									<PageControl
										target={p()}
										disabled={false}
										current={p() === props.page}
										label={p() === props.page ? `Page ${String(p())}, current page` : `Page ${String(p())}`}
										variant="ghost"
										hrefFor={props.hrefFor}
										onPageChange={props.onPageChange}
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
						target={props.page + 1}
						disabled={props.page >= props.pageCount}
						label="Next page"
						variant="secondary"
						hrefFor={props.hrefFor}
						onPageChange={props.onPageChange}
					>
						<IconChevronRight size={14} />
					</PageControl>
				</li>
			</ul>
		</nav>
	);
}
