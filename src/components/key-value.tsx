import { For, omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";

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
			<dd class={["kv-value", { "kv-mono": !!props.mono }]}>{props.value}</dd>
		</>
	);
}

/** A `<dl>` with aligned labels; stacks label over value on narrow screens. */
export function KeyValue(props: KeyValueProps) {
	const rest = omit(props, "items", "bare", "children", "class");

	return (
		<dl class={["kv", { "kv-bare": !!props.bare }, props.class]} {...rest}>
			<Show when={props.items} fallback={props.children}>
				{(items) => <For each={items()}>{(item) => <KeyValueRow {...item} />}</For>}
			</Show>
		</dl>
	);
}
