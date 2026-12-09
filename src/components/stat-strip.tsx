import { For, type JSX, Show, createMemo, splitProps } from "solid-js";
import { Stat, type StatProps } from "./stat";

export type StatStripItem = StatProps;

export type StatStripProps = {
	/** One cell per item. Or pass `<Stat>`s as children. */
	items?: StatStripItem[];
	/** Cells per row at full width (default 4); narrow screens (≤ 640px) show at most 2. A short last row stretches to fill. */
	columns?: number;
	/** Accessible name of the group, e.g. "pipeline totals". */
	label?: string;
	children?: JSX.Element;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "children">;

/** Stats joined into one bordered strip: hairlines between cells, left-aligned figures. */
export function StatStrip(props: StatStripProps) {
	const [local, rest] = splitProps(props, ["items", "columns", "label", "children", "class", "style"]);
	// Read once: an inline `items={[…]}` is a getter that rebuilds any JSX deltas per read.
	const items = createMemo(() => local.items);

	const columns = () => Math.max(1, Math.floor(local.columns ?? 4));
	const style = (): JSX.CSSProperties | string => {
		const vars = {
			"--stat-strip-columns": String(columns()),
			"--stat-strip-columns-narrow": String(Math.min(columns(), 2)),
		};
		if (typeof local.style === "string") {
			const declarations = Object.entries(vars).map(([name, value]) => `${name}:${value}`);
			return [local.style, ...declarations].join(";");
		}
		return { ...local.style, ...vars };
	};

	return (
		<div
			class={local.class ? `stat-strip ${local.class}` : "stat-strip"}
			role="group"
			aria-label={local.label}
			style={style()}
			{...rest}
		>
			<Show when={items()} fallback={local.children}>
				{(list) => <For each={list()}>{(item) => <Stat {...item} />}</For>}
			</Show>
		</div>
	);
}
