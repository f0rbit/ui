import { type JSX, For, Show, splitProps } from "solid-js";

export type KeyValueItem = {
	label: JSX.Element;
	value: JSX.Element;
	/** Render the value in the mono font (ids, hashes). */
	mono?: boolean;
};

export type KeyValueProps = {
	/** Rows; or pass `<dt>`/`<dd>` pairs (or `KeyValueRow`s) as children. */
	items?: KeyValueItem[];
	/** Drop the outer border and padding, for use inside a Card. */
	bare?: boolean;
	children?: JSX.Element;
} & JSX.HTMLAttributes<HTMLDListElement>;

export type KeyValueRowProps = KeyValueItem;

export function KeyValueRow(props: KeyValueRowProps) {
	return (
		<>
			<dt class="kv-label">{props.label}</dt>
			<dd class={`kv-value ${props.mono ? "kv-mono" : ""}`.trim()}>{props.value}</dd>
		</>
	);
}

/** A `<dl>` with aligned labels; stacks label over value on narrow screens. */
export function KeyValue(props: KeyValueProps) {
	const [local, rest] = splitProps(props, ["items", "bare", "children", "class"]);
	const classes = () => `kv ${local.bare ? "kv-bare" : ""} ${local.class ?? ""}`.trim();

	return (
		<dl class={classes()} {...rest}>
			<Show when={local.items} fallback={local.children}>
				{(items) => <For each={items()}>{(item) => <KeyValueRow {...item} />}</For>}
			</Show>
		</dl>
	);
}
