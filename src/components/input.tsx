import { isServer, type JSX } from "@solidjs/web";
import { createEffect, omit, onSettled } from "solid-js";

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
 * <textarea> and <select>, so the components set the property themselves (effects run once
 * hydration completes and on every change). `undefined`/`null` = uncontrolled: the element is left
 * alone.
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

export function Input(props: InputProps) {
	const rest = omit(props, "error", "class", "disabled");
	const classes = () => ["input", { "input-error": !!props.error }, props.class];
	// <input value> is honoured as the default value, so the server attribute already shows it.
	return <input class={classes()} disabled={props.disabled} {...rest} />;
}

export function Textarea(props: TextareaProps) {
	const rest = omit(props, "error", "class", "disabled", "value", "children");
	const classes = () => ["textarea", { "input-error": !!props.error }, props.class];
	let textarea_ref: HTMLTextAreaElement | undefined;
	// Registered before the server branch: the effect owns a hydration id on both sides, so the
	// textarea below gets the same key on the server and the client.
	createEffect(
		() => props.value,
		(value) => {
			syncValue(textarea_ref, value);
		},
	);
	if (isServer) {
		// The value is the element's text content on the server (escaped by Solid). Bound as
		// `textContent`, not as a child: a `{props.value}` child allocates a hydration id on the
		// server that the client's childless <textarea> never does, so every later sibling's key
		// drifted by one and its markup was recreated detached (the value vanished).
		return (
			<textarea
				class={classes()}
				disabled={props.disabled}
				textContent={props.value === undefined ? undefined : String(props.value)}
				{...rest}
			/>
		);
	}
	return <textarea ref={(el) => (textarea_ref = el)} class={classes()} disabled={props.disabled} {...rest} />;
}

export function Select(props: SelectProps) {
	const rest = omit(props, "error", "class", "disabled", "children", "value");
	const classes = () => ["select", { "input-error": !!props.error }, props.class];
	let select_ref: HTMLSelectElement | undefined;
	createEffect(
		// Value changes are re-applied here (the spread never carries `value`).
		() => props.value,
		(value) => {
			syncValue(select_ref, value);
		},
	);
	// Options that appear after the value was set (async lists, <Show>) select nothing at first, so
	// re-apply the bound value whenever the option set changes. A DOM observer rather than a
	// `children()` memo: the options must render directly under the <select> on both sides, or the
	// server's `ssrOption` owner and the client's hydration keys drift apart.
	onSettled(() => {
		if (isServer || select_ref === undefined) return;
		const observer = new MutationObserver(() => {
			syncValue(select_ref, props.value);
		});
		observer.observe(select_ref, { childList: true, subtree: true });
		return () => {
			observer.disconnect();
		};
	});
	if (isServer) {
		// `value` is bound directly on the <select> (never through the spread): the Solid 2 SSR
		// compiler reads it once via `ssrSelect` and each <option> below asks `ssrOption` whether it
		// is selected, so the first paint (and a page that never hydrates) shows the bound value. The
		// options therefore resolve here, beneath the select's owner — a `children()` memo made above
		// it would resolve them outside the select and `ssrOption` would find no state.
		return (
			<span class="select-wrap">
				<select value={props.value} class={classes()} disabled={props.disabled} {...rest}>
					{props.children}
				</select>
			</span>
		);
	}
	return (
		<span class="select-wrap">
			<select ref={(el) => (select_ref = el)} class={classes()} disabled={props.disabled} {...rest}>
				{props.children}
			</select>
		</span>
	);
}
