import { type JSX, children, createEffect, splitProps } from "solid-js";
import { isServer } from "solid-js/web";

export type InputProps = {
	error?: boolean;
} & JSX.InputHTMLAttributes<HTMLInputElement>;

export type TextareaProps = {
	error?: boolean;
} & JSX.TextareaHTMLAttributes<HTMLTextAreaElement>;

export type SelectProps = {
	error?: boolean;
} & JSX.SelectHTMLAttributes<HTMLSelectElement>;

type FieldValue = string | number | string[] | undefined;

/**
 * Write a bound value to the element's `.value` property. Browsers ignore a `value` ATTRIBUTE on
 * <textarea> and <select>, and Solid skips property writes while hydrating, so the components set
 * the property themselves once hydrated (effects are deferred until hydration completes) and on
 * every change. `undefined`/`null` = uncontrolled: the element is left alone.
 */
const syncValue = (el: HTMLTextAreaElement | HTMLSelectElement | undefined, value: FieldValue | null) => {
	if (!el || value === undefined || value === null) return;
	if (el instanceof HTMLSelectElement && el.multiple && Array.isArray(value)) {
		const wanted = new Set(value);
		for (const option of el.options) option.selected = wanted.has(option.value);
		return;
	}
	const next = String(value);
	if (el.value !== next) el.value = next;
};

const selectedValues = (value: FieldValue | null): string[] => {
	if (value === undefined || value === null) return [];
	return Array.isArray(value) ? value : [String(value)];
};

/** Solid's server build renders to `{ t }` chunks that JSX.Element doesn't model; they are valid children there. */
const isChild = (_node: unknown): _node is JSX.Element => true;

/** How Solid's server build escapes an attribute value (`&` and `"`). */
const escapeAttribute = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Server only: add `selected` to the <option>s whose `value` attribute matches, so the first paint
 * (and a page that never hydrates) shows the bound value. Solid's server build renders children
 * to `{ t: string }` chunks (or strings / arrays of them); anything else is left untouched and the
 * client sync after hydration still corrects it. Only options with an explicit `value` attribute
 * are matched — an option whose value is its text gets selected on the client.
 */
const markSelected = (node: unknown, values: string[], multiple: boolean, state: { done: boolean }): unknown => {
	if (Array.isArray(node)) return node.map((child) => markSelected(child, values, multiple, state));
	if (typeof node !== "object" || node === null || !("t" in node) || typeof node.t !== "string") return node;
	const pattern = new RegExp(
		`<option\\b(?![^>]*\\sselected\\b)([^>]*\\svalue="(?:${values.map((v) => escapeRegExp(escapeAttribute(v))).join("|")})")`,
		"g",
	);
	const t = node.t.replace(pattern, (match: string, attrs: string) => {
		if (state.done && !multiple) return match;
		state.done = true;
		return `<option selected${attrs}`;
	});
	return { ...node, t };
};

export function Input(props: InputProps) {
	const [local, rest] = splitProps(props, ["error", "class", "disabled"]);
	const classes = () => `input ${local.error ? "input-error" : ""} ${local.class ?? ""}`.trim();
	// <input value> is honoured as the default value, so the server attribute already shows it.
	return <input class={classes()} disabled={local.disabled} {...rest} />;
}

export function Textarea(props: TextareaProps) {
	const [local, rest] = splitProps(props, ["error", "class", "disabled", "value", "children"]);
	const classes = () => `textarea ${local.error ? "input-error" : ""} ${local.class ?? ""}`.trim();
	if (isServer) {
		// The value is the element's text content on the server (escaped by Solid).
		return (
			<textarea class={classes()} disabled={local.disabled} {...rest}>
				{local.value}
			</textarea>
		);
	}
	let textarea_ref: HTMLTextAreaElement | undefined;
	createEffect(() => {
		syncValue(textarea_ref, local.value);
	});
	return <textarea ref={(el) => (textarea_ref = el)} class={classes()} disabled={local.disabled} {...rest} />;
}

export function Select(props: SelectProps) {
	const [local, rest] = splitProps(props, ["error", "class", "disabled", "children", "value"]);
	const classes = () => `select ${local.error ? "input-error" : ""} ${local.class ?? ""}`.trim();
	const options = children(() => local.children);
	if (isServer) {
		const values = selectedValues(local.value);
		const rendered = () => {
			const marked =
				values.length === 0 ? options() : markSelected(options(), values, rest.multiple === true, { done: false });
			return isChild(marked) ? marked : undefined;
		};
		return (
			<span class="select-wrap">
				<select class={classes()} disabled={local.disabled} {...rest}>
					{rendered()}
				</select>
			</span>
		);
	}
	let select_ref: HTMLSelectElement | undefined;
	createEffect(() => {
		// Re-sync when the options change too: a value set before its <option> exists selects nothing.
		options();
		syncValue(select_ref, local.value);
	});
	return (
		<span class="select-wrap">
			<select ref={(el) => (select_ref = el)} class={classes()} disabled={local.disabled} {...rest}>
				{options()}
			</select>
		</span>
	);
}
