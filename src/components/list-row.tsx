import { omit, Show } from "solid-js";
import { dynamic, type JSX } from "@solidjs/web";
import { slot } from "./slot";

export type ListRowProps = {
	leading?: JSX.Element;
	title: JSX.Element;
	subtitle?: JSX.Element;
	/** Rendered above the row's click target, so it may hold its own buttons/links */
	trailing?: JSX.Element;
	/** Clamps the title (link, button or plain) to this many lines */
	titleLines?: 1 | 2 | 3;
	/** `center` (default) centres the leading mark on the row; `first-line` keeps it on the title's first line */
	leadingAlign?: "center" | "first-line";
	/** `center` (default) centres the trailing on the row; `start` pins it to the title's first line, above the subtitle */
	trailingAlign?: "center" | "start";
	/** Makes the title a link whose hit area covers the whole row */
	href?: string;
	/** Makes the title a button whose hit area covers the whole row (ignored when `href` is set) */
	onClick?: (e: MouseEvent) => void;
	selected?: boolean;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "title" | "onClick">;

export type ListRowGroupProps = { children: JSX.Element } & JSX.HTMLAttributes<HTMLDivElement>;

export function ListRow(props: ListRowProps) {
	const rest = omit(
		props,
		"leading",
		"title",
		"subtitle",
		"trailing",
		"titleLines",
		"leadingAlign",
		"trailingAlign",
		"href",
		"onClick",
		"selected",
		"class",
	);

	const leading = slot(() => props.leading);
	const label = slot(() => props.title);
	const subtitle = slot(() => props.subtitle);
	const trailing = slot(() => props.trailing);

	const interactive = () => props.href !== undefined || !!props.onClick;
	const classes = () => [
		"list-row",
		interactive() && "list-row-interactive",
		!!props.selected && "list-row-selected",
		leading.filled() && "list-row-has-leading",
		props.class,
	];

	const current = () => (props.selected ? "true" : undefined);

	// Whole-row link: the title element varies by the action prop (a / button / plain span), the
	// Tab pattern — the row stays a div so `trailing` can hold its own interactive elements.
	const Title = dynamic<"a" | "button" | "span">(() =>
		props.href !== undefined ? "a" : props.onClick ? "button" : "span",
	);
	const titleClass = () => (interactive() ? "list-row-action" : "list-row-label");

	return (
		<div
			class={classes()}
			data-selected={props.selected ? "" : undefined}
			data-title-lines={props.titleLines}
			data-leading={props.leadingAlign}
			data-trailing={props.trailingAlign}
			{...rest}
		>
			<Show when={leading.filled()}>
				<span class="list-row-leading">{leading()}</span>
			</Show>
			<span class="list-row-title">
				<Title
					class={titleClass()}
					href={props.href}
					type={props.href === undefined && props.onClick ? "button" : undefined}
					aria-current={props.href !== undefined ? current() : undefined}
					aria-pressed={props.href === undefined && props.onClick && props.selected ? "true" : undefined}
					onClick={props.href === undefined ? props.onClick : undefined}
				>
					{label()}
				</Title>
			</span>
			<Show when={subtitle.filled()}>
				<span class="list-row-subtitle">{subtitle()}</span>
			</Show>
			<Show when={trailing.filled()}>
				<span class="list-row-trailing">{trailing()}</span>
			</Show>
		</div>
	);
}

export function ListRowGroup(props: ListRowGroupProps) {
	const rest = omit(props, "class", "children");

	return (
		<div class={["list-row-group", props.class]} {...rest}>
			{props.children}
		</div>
	);
}
