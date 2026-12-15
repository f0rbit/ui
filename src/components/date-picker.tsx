import { type JSX, Show, createSignal, createUniqueId, splitProps } from "solid-js";
import { compareIso, parseIsoDate, type IsoDate } from "./calendar-date";
import { Calendar } from "./calendar";
import { Button } from "./button";
import { IconCalendar } from "./icon";
import { useAnchoredPanel, useDocumentListener, useElementListener } from "./overlay";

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
	/** Accessible name shared by the entry input and the calendar dialog. */
	label: string;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "onChange" | "value" | "label">;

/**
 * An ISO date field with an anchored calendar panel. The panel opens with `keepSide: true`: under
 * the compact look a month is 4–6 rows (≈64px apart), so re-flipping on every paging would move
 * the panel under the pointer — the side is chosen on the first placement and kept until close.
 */
export function DatePicker(props: DatePickerProps) {
	const [local, rest] = splitProps(props, [
		"value",
		"onChange",
		"today",
		"min",
		"max",
		"isDateDisabled",
		"locale",
		"weekStartsOn",
		"label",
		"class",
	]);

	const panelId = `date-picker-${createUniqueId()}`;
	const [open, setOpen] = createSignal(false);
	const [text, setText] = createSignal(local.value ?? "");
	let container_ref: HTMLDivElement | undefined;
	let field_ref: HTMLDivElement | undefined;
	// HTMLElement satisfies AnchorTarget; kept concrete for the focus-restore below.
	let trigger_ref: HTMLElement | undefined;
	let input_ref: HTMLInputElement | undefined;
	let panel_ref: HTMLDivElement | undefined;

	const display = () => local.value ?? text();

	const commit = () => {
		if (!input_ref) return;
		const candidate = input_ref.value.trim();
		const valid = parseIsoDate(candidate) !== null && !isDisabled(candidate);
		if (valid) {
			setText(candidate);
			local.onChange?.(candidate);
			return;
		}
		// Invalid entry keeps the previous value: rewrite the element, the signal may be unchanged.
		input_ref.value = display();
	};

	const isDisabled = (iso: IsoDate): boolean =>
		(local.min !== undefined && compareIso(iso, local.min) < 0) ||
		(local.max !== undefined && compareIso(iso, local.max) > 0) ||
		(local.isDateDisabled?.(iso) ?? false);

	const close = (restore_focus: boolean) => {
		if (!open()) return;
		setOpen(false);
		if (restore_focus) trigger_ref?.focus();
	};

	const selectAndClose = (iso: IsoDate) => {
		if (isDisabled(iso)) return;
		setText(iso);
		local.onChange?.(iso);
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
		<div {...rest} ref={(el) => (container_ref = el)} class={`date-picker ${local.class ?? ""}`.trim()}>
			<div class="date-picker-field" ref={(el) => (field_ref = el)}>
				<input
					ref={(el) => (input_ref = el)}
					class="input date-picker-input"
					type="text"
					spellcheck={false}
					placeholder="YYYY-MM-DD"
					aria-label={local.label}
					aria-haspopup="dialog"
					aria-expanded={open()}
					value={display()}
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
					aria-expanded={open()}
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
					aria-label={local.label}
					tabIndex={-1}
					class="date-picker-panel"
				>
					<Calendar
						value={local.value}
						onChange={selectAndClose}
						today={local.today}
						min={local.min}
						max={local.max}
						isDateDisabled={local.isDateDisabled}
						locale={local.locale}
						weekStartsOn={local.weekStartsOn}
					/>
				</div>
			</Show>
		</div>
	);
}
