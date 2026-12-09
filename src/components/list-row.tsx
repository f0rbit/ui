import { type JSX, Show, splitProps } from "solid-js";
import { slot } from "./slot";

export type ListRowProps = {
	leading?: JSX.Element;
	title: JSX.Element;
	subtitle?: JSX.Element;
	/** Rendered above the row's click target, so it may hold its own buttons/links */
	trailing?: JSX.Element;
	/** Makes the title a link whose hit area covers the whole row */
	href?: string;
	/** Makes the title a button whose hit area covers the whole row (ignored when `href` is set) */
	onClick?: (e: MouseEvent) => void;
	selected?: boolean;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "title" | "onClick">;

export function ListRow(props: ListRowProps) {
	const [local, rest] = splitProps(props, [
		"leading",
		"title",
		"subtitle",
		"trailing",
		"href",
		"onClick",
		"selected",
		"class",
	]);

	const leading = slot(() => local.leading);
	const label = slot(() => local.title);
	const subtitle = slot(() => local.subtitle);
	const trailing = slot(() => local.trailing);

	const classes = () => {
		const parts = ["list-row"];
		if (local.href !== undefined || local.onClick) parts.push("list-row-interactive");
		if (local.selected) parts.push("list-row-selected");
		if (leading.filled()) parts.push("list-row-has-leading");
		if (local.class) parts.push(local.class);
		return parts.join(" ");
	};

	const current = () => (local.selected ? "true" : undefined);

	const title = () => {
		if (local.href !== undefined) {
			return (
				<a class="list-row-action" href={local.href} aria-current={current()}>
					{label()}
				</a>
			);
		}
		if (local.onClick) {
			const handler = local.onClick;
			return (
				<button
					type="button"
					class="list-row-action"
					aria-pressed={local.selected ? "true" : undefined}
					onClick={handler}
				>
					{label()}
				</button>
			);
		}
		return label();
	};

	return (
		<div class={classes()} data-selected={local.selected ? "" : undefined} {...rest}>
			<Show when={leading.filled()}>
				<span class="list-row-leading">{leading()}</span>
			</Show>
			<span class="list-row-title">{title()}</span>
			<Show when={subtitle.filled()}>
				<span class="list-row-subtitle">{subtitle()}</span>
			</Show>
			<Show when={trailing.filled()}>
				<span class="list-row-trailing">{trailing()}</span>
			</Show>
		</div>
	);
}
