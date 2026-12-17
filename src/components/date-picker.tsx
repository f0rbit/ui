import { Show, createSignal, createUniqueId, omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { compareIso, parseIsoDate, type IsoDate } from "./calendar-date";
import { Calendar } from "./calendar";
import { Button } from "./button";
import { IconCalendar } from "./icon";
import { useAnchoredPanel, useDocumentListener, useElementListener } from "./overlay";
import { ariaBool } from "./aria";

export type DatePickerProps = {
	value?: IsoDate | null;
	/** Called with a valid, selectable ISO date — from the calendar, a committed entry or Enter. */
	onChange?: (iso: IsoDate) => void;
	/** Today, passed in — the component never reads the clock. */
	today: IsoDate;
	min?: IsoDate;
	max?: IsoDate;
	isDateDisabled?: (iso: IsoDate) => boolean;
	locale?: string;
	weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
	/** Accessible name shared by the entry input and the calendar dialog, shown as a visible
	 *  caption unless hideLabel is set. */
	label: string;
	/** Hide the visible caption; `label` stays the accessible name. */
	hideLabel?: boolean;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "onChange" | "value" | "label">;

/**
 * An ISO date field with an anchored calendar panel. The panel opens with `keepSide: true`: under
 * the compact look a month is 4–6 rows (≈64px apart), so re-flipping on every paging would move
 * the panel under the pointer — the side is chosen on the first placement and kept until close.
 */
export function DatePicker(props: DatePickerProps) {
	const rest = omit(
		props,
		"value",
		"onChange",
		"today",
		"min",
		"max",
		"isDateDisabled",
		"locale",
		"weekStartsOn",
		"label",
		"hideLabel",
		"class",
	);

	const panelId = `date-picker-${createUniqueId()}`;
	const [open, setOpen] = createSignal(false);
	// The entry text follows the external value (writable derived): a manual commit holds
	// until the next external value change — the same pattern as Calendar's view. While
	// typing, the raw entry lives in `draft`, so a rebinding never overwrites it
	// (UNCOMMITTED_INPUT_OVERWRITTEN — the NumberInput recipe).
	// `committed_text` mirrors the committed value for imperative reads: commit() is
	// reachable from useAnchoredPanel's APPLY (the onShown focus fires a blur on the
	// entry), and a signal read there is STRICT_READ_UNTRACKED — the dropdown.tsx
	// `pending_focus` pattern: mirror the value in a plain variable, updated at every
	// write site and in the derived's re-derivation. Seeded by the compute itself: a
	// top-level `props.value` read would be a STRICT_READ_UNTRACKED read in the body.
	let committed_text = "";
	const [text, setText] = createSignal(() => {
		const seeded = props.value ?? "";
		committed_text = seeded;
		return seeded;
	});
	const setCommitted = (value: string) => {
		committed_text = value;
		setText(value);
	};
	const [draft, setDraft] = createSignal<string | null>(null);
	let container_ref: HTMLDivElement | undefined;
	let field_ref: HTMLDivElement | undefined;
	// HTMLElement satisfies AnchorTarget; kept concrete for the focus-restore below.
	let trigger_ref: HTMLElement | undefined;
	let input_ref: HTMLInputElement | undefined;
	let panel_ref: HTMLDivElement | undefined;

	const display = () => draft() ?? text();

	const commit = () => {
		if (!input_ref) return;
		const candidate = input_ref.value.trim();
		const valid = parseIsoDate(candidate) !== null && !isDisabled(candidate);
		setDraft(null);
		if (valid) {
			setCommitted(candidate);
			props.onChange?.(candidate);
			return;
		}
		// Invalid entry keeps the previous value: rewrite the element now — the draft
		// write lands on flush, and when the signal is unchanged no rebinding re-runs.
		// The mirror, not the signal: this path runs inside the anchored-panel apply.
		input_ref.value = committed_text;
	};

	const isDisabled = (iso: IsoDate): boolean =>
		(props.min !== undefined && compareIso(iso, props.min) < 0) ||
		(props.max !== undefined && compareIso(iso, props.max) > 0) ||
		(props.isDateDisabled?.(iso) ?? false);

	const close = (restore_focus: boolean) => {
		if (!open()) return;
		setOpen(false);
		if (restore_focus) trigger_ref?.focus();
	};

	const selectAndClose = (iso: IsoDate) => {
		if (isDisabled(iso)) return;
		setCommitted(iso);
		props.onChange?.(iso);
		close(true);
	};

	const toggle = () => {
		if (open()) close(false);
		else setOpen(true);
	};

	const handlePointerDown = (event: PointerEvent) => {
		if (!open()) return;
		if (event.target instanceof Node && container_ref?.contains(event.target)) return;
		close(false);
	};

	// Native listener on the wrapper (not Solid's delegated onKeyDown, which runs at document):
	// with stopPropagation, so a Modal's document listener never also sees it.
	const handleContainerKeyDown = (event: KeyboardEvent) => {
		if (event.key !== "Escape" || !open()) return;
		close(true);
		event.stopPropagation();
	};

	useDocumentListener("pointerdown", handlePointerDown);
	useElementListener(() => container_ref, "keydown", handleContainerKeyDown);

	useAnchoredPanel({
		open,
		// The field wrapper anchors the panel: the panel aligns with the field's start edge, not
		// with the trailing calendar trigger inside it.
		trigger: () => field_ref,
		panel: () => panel_ref,
		side: () => "bottom",
		align: () => "start",
		keepSide: () => true,
		// Focus logic runs after the panel is anchored: a display:none panel can't take focus.
		onShown: (panel) => panel.querySelector<HTMLElement>(".calendar-day[data-roving]")?.focus(),
	});

	return (
		<div {...rest} ref={(el) => (container_ref = el)} class={["date-picker", props.class]}>
			<Show when={!props.hideLabel}>
				<span class="field-caption">{props.label}</span>
			</Show>
			<div class="date-picker-field" ref={(el) => (field_ref = el)}>
				<input
					ref={(el) => (input_ref = el)}
					class="input date-picker-input"
					type="text"
					spellcheck="false"
					placeholder="YYYY-MM-DD"
					aria-label={props.label}
					aria-haspopup="dialog"
					aria-expanded={ariaBool(open())}
					value={display()}
					onInput={(event) => {
						setDraft(event.currentTarget.value);
					}}
					onBlur={() => {
						commit();
					}}
					onKeyDown={(event) => {
						if (event.key === "Enter") commit();
					}}
				/>
				<Button
					variant="ghost"
					icon
					label="Open calendar"
					class="date-picker-trigger"
					aria-haspopup="dialog"
					aria-expanded={ariaBool(open())}
					aria-controls={panelId}
					onClick={toggle}
					ref={(el) => (trigger_ref = el)}
				>
					<IconCalendar />
				</Button>
			</div>
			<Show when={open()}>
				<div
					ref={(el) => (panel_ref = el)}
					id={panelId}
					role="dialog"
					aria-label={props.label}
					tabindex={-1}
					class="date-picker-panel"
				>
					<Calendar
						value={props.value}
						onChange={selectAndClose}
						today={props.today}
						min={props.min}
						max={props.max}
						isDateDisabled={props.isDateDisabled}
						locale={props.locale}
						weekStartsOn={props.weekStartsOn}
					/>
				</div>
			</Show>
		</div>
	);
}
