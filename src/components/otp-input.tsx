import type { JSX } from "@solidjs/web";
import { For, Show, createEffect, createMemo, createSignal, flush, omit, untrack } from "solid-js";
import {
	activeRange,
	caretSelection,
	insertAt,
	layoutOf,
	lengthOf,
	sanitize,
	showsCaret,
	type OtpCharset,
	type OtpSelection,
} from "./otp-model";

export type { OtpCharset } from "./otp-model";

export type OtpInputProps = {
	/** Accessible name for the input, shown as a visible caption unless hideLabel is set. */
	label: string;
	/** Hide the visible caption; `label` stays the accessible name. */
	hideLabel?: boolean;
	/** Slot count per group; the code length is their sum. Default [3, 3]. */
	groups?: readonly number[];
	/** Controlled code. Omit to use defaultValue. */
	value?: string;
	defaultValue?: string;
	onValueChange?: (value: string) => void;
	/** Fires each time an edit takes the code to full length; never on mount. */
	onComplete?: (code: string) => void;
	/** Default "numeric"; "alphanumeric" accepts letters and uppercases them. */
	charset?: OtpCharset;
	/** Sets aria-invalid and the error styling. Always pair it with visible message text (aria-describedby). */
	error?: boolean;
	onFocus?: (event: FocusEvent) => void;
	onBlur?: (event: FocusEvent) => void;
} & Omit<
	JSX.InputHTMLAttributes<HTMLInputElement>,
	| "value"
	| "defaultValue"
	| "maxlength"
	| "pattern"
	| "inputmode"
	| "autocomplete"
	| "type"
	| "onInput"
	| "onPaste"
	| "onKeyDown"
	| "onKeyUp"
	| "onClick"
	| "onSelect"
	| "onFocus"
	| "onBlur"
>;

const defaultGroups: readonly number[] = [3, 3];

/** Where a navigation key puts the caret: `size` is the code length typed so far. */
const moves = new Map<string, (selection: OtpSelection, size: number) => number>([
	["ArrowLeft", (selection) => selection.start - 1],
	["ArrowRight", (selection) => (selection.end > selection.start ? selection.end : selection.start + 1)],
	["Home", () => 0],
	["End", (_selection, size) => size],
]);

/** Index of the slot under `x`, or undefined when the point is between or outside the slots. */
const slotAt = (input: HTMLInputElement, x: number): number | undefined => {
	const slots = [...(input.parentElement?.querySelectorAll(".otp-input-slot") ?? [])];
	const index = slots.findIndex((slot) => {
		const rect = slot.getBoundingClientRect();
		return x >= rect.left && x < rect.right;
	});
	return index === -1 ? undefined : index;
};

export function OtpInput(props: OtpInputProps) {
	const rest = omit(
		props,
		"label",
		"hideLabel",
		"groups",
		"value",
		"defaultValue",
		"onValueChange",
		"onComplete",
		"charset",
		"error",
		"disabled",
		"class",
		"onFocus",
		"onBlur",
	);
	const charset = () => props.charset ?? "numeric";
	const layout = createMemo(() => layoutOf(props.groups ?? defaultGroups));
	const length = createMemo(() => lengthOf(props.groups ?? defaultGroups));
	const clean = (text: string) => sanitize(text, charset()).slice(0, length());

	const [internal, setInternal] = createSignal(untrack(() => clean(props.defaultValue ?? "")));
	const committed = () => (props.value === undefined ? internal() : clean(props.value));

	// null while the user is editing; an edit shows through it before the parent has answered.
	const [draft, setDraft] = createSignal<string | null>(null);
	const display = () => draft() ?? committed();

	const [selection, setSelection] = createSignal<OtpSelection>({ start: 0, end: 0 });
	const [focused, setFocused] = createSignal(false);
	const range = () => activeRange(display(), selection(), length(), focused());
	const isActive = (index: number) => {
		const current = range();
		return current !== null && index >= current.start && index < current.end;
	};
	const hasCaret = (index: number) => isActive(index) && showsCaret(display(), range());

	// The last code this component emitted or was handed; onComplete compares against it.
	let last_value = untrack(committed);
	createEffect(committed, (value) => {
		last_value = value;
		setDraft(null);
	});

	const commit = (next: string) => {
		const previous = last_value;
		last_value = next;
		if (props.value === undefined) setInternal(next);
		if (next === previous) return;
		props.onValueChange?.(next);
		if (next.length === length() && previous.length !== length()) props.onComplete?.(next);
	};

	const select = (input: HTMLInputElement, target: OtpSelection) => {
		input.setSelectionRange(target.start, target.end);
		setSelection(target);
	};

	// A collapsed caret before the append position becomes a 1-character selection, so typing replaces that slot.
	const syncSelection = (input: HTMLInputElement) => {
		const start = input.selectionStart ?? 0;
		const end = input.selectionEnd ?? start;
		const target = start === end ? caretSelection(input.value.length, start) : { start, end };
		if (target.start !== start || target.end !== end) input.setSelectionRange(target.start, target.end);
		setSelection(target);
	};

	const write = (input: HTMLInputElement, next: string, caret: number) => {
		setDraft(next);
		input.value = next;
		select(input, caretSelection(next.length, caret));
		commit(next);
		// A controlled parent that ignored the edit never re-runs the committed effect: settle the
		// parent's answer now and snap back to it, instead of showing the rejected text until blur.
		if (props.value !== undefined) {
			flush();
			const answer = untrack(committed);
			if (answer !== next) {
				last_value = answer;
				setDraft(null);
				input.value = answer;
				select(input, caretSelection(answer.length, Math.min(caret, answer.length)));
			}
		}
	};

	const handleInput: JSX.EventHandler<HTMLInputElement, InputEvent> = (event) => {
		const input = event.currentTarget;
		const caret = input.selectionStart ?? input.value.length;
		write(input, clean(input.value), clean(input.value.slice(0, caret)).length);
	};

	// maxlength would truncate "123 456" before it could be sanitised, so paste never reaches the native path.
	const handlePaste: JSX.EventHandler<HTMLInputElement, ClipboardEvent> = (event) => {
		event.preventDefault();
		const input = event.currentTarget;
		if (input.readOnly) return;
		const text = sanitize(event.clipboardData?.getData("text") ?? "", charset());
		const at = { start: input.selectionStart ?? input.value.length, end: input.selectionEnd ?? input.value.length };
		const next = insertAt(input.value, at, text, length());
		write(input, next.value, next.caret);
	};

	const handleKeyDown: JSX.EventHandler<HTMLInputElement, KeyboardEvent> = (event) => {
		if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
		const input = event.currentTarget;
		const start = input.selectionStart ?? 0;
		const move = moves.get(event.key);
		if (move === undefined) return;
		event.preventDefault();
		const at = move({ start, end: input.selectionEnd ?? start }, input.value.length);
		select(input, caretSelection(input.value.length, at));
	};

	const handleClick: JSX.EventHandler<HTMLInputElement, MouseEvent> = (event) => {
		const input = event.currentTarget;
		const index = input.selectionStart === input.selectionEnd ? slotAt(input, event.clientX) : undefined;
		if (index === undefined) {
			syncSelection(input);
			return;
		}
		select(input, caretSelection(input.value.length, index));
	};

	const handleFocus: JSX.EventHandler<HTMLInputElement, FocusEvent> = (event) => {
		const input = event.currentTarget;
		setFocused(true);
		if (input.selectionStart === input.selectionEnd) input.setSelectionRange(input.value.length, input.value.length);
		syncSelection(input);
		props.onFocus?.(event);
	};

	const handleBlur: JSX.EventHandler<HTMLInputElement, FocusEvent> = (event) => {
		setFocused(false);
		setDraft(null);
		props.onBlur?.(event);
	};

	return (
		<span class={["otp-input", props.class]}>
			<Show when={!props.hideLabel}>
				<span class="field-caption">{props.label}</span>
			</Show>
			<span class={["otp-input-box", { "otp-input-error": props.error === true }]}>
				<span class="otp-input-slots" aria-hidden="true">
					<For each={layout()}>
						{(group) => (
							<>
								<Show when={group.offset > 0}>
									<span class="otp-input-sep" />
								</Show>
								<span class="otp-input-group">
									<For each={group.indexes}>
										{(index) => (
											<span class="otp-input-slot" data-active={isActive(index) ? "" : undefined}>
												{display().charAt(index)}
												<Show when={hasCaret(index)}>
													<span class="otp-input-caret" />
												</Show>
											</span>
										)}
									</For>
								</span>
							</>
						)}
					</For>
				</span>
				<input
					type="text"
					class="otp-input-field"
					autocomplete="one-time-code"
					inputmode={charset() === "numeric" ? "numeric" : "text"}
					pattern={charset() === "numeric" ? "[0-9]*" : "[A-Za-z0-9]*"}
					maxlength={length()}
					spellcheck="false"
					autocapitalize="off"
					autocorrect="off"
					aria-label={props.label}
					aria-invalid={props.error ? "true" : undefined}
					disabled={props.disabled}
					{...rest}
					value={display()}
					onInput={handleInput}
					onPaste={handlePaste}
					onKeyDown={handleKeyDown}
					onKeyUp={(event) => {
						syncSelection(event.currentTarget);
					}}
					onSelect={(event) => {
						syncSelection(event.currentTarget);
					}}
					onClick={handleClick}
					onFocus={handleFocus}
					onBlur={handleBlur}
				/>
			</span>
		</span>
	);
}
