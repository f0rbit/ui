import { For, createMemo, createSignal, flush, omit, onSettled, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import {
	addDays,
	addMonths,
	compareIso,
	formatIsoDate,
	monthWeeks,
	parseIsoDate,
	type IsoDate,
	weekdayOf,
} from "./calendar-date";
import { Button } from "./button";
import { focusByKey } from "./focus";
import { IconChevronLeft, IconChevronRight } from "./icon";

export type CalendarProps = {
	/** The selected date (controlled); omit or null for no selection. */
	value?: IsoDate | null;
	onChange?: (iso: IsoDate) => void;
	min?: IsoDate;
	max?: IsoDate;
	isDateDisabled?: (iso: IsoDate) => boolean;
	/** Today, passed in — the component never reads the clock. */
	today: IsoDate;
	/** BCP 47 tag for month/weekday names. Fixed default so SSR and hydration agree. */
	locale?: string;
	/** First day of the week: 0 = Sunday … 6 = Saturday (default 1, Monday). */
	weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "onChange" | "value">;

type Month = { year: number; month: number };

/** 2026-12-13 is a Sunday; the array covers Sunday…Saturday in UTC. */
const WEEK_REFERENCE = Array.from({ length: 7 }, (_, i) => Date.UTC(2026, 11, 13 + i));

const monthOf = (iso: IsoDate): Month => {
	const parsed = parseIsoDate(iso);
	return parsed ? { year: parsed.year, month: parsed.month } : { year: 0, month: 1 };
};

const sameMonth = (a: Month, b: Month): boolean => a.year === b.year && a.month === b.month;

export function Calendar(props: CalendarProps) {
	const rest = omit(
		props,
		"value",
		"onChange",
		"min",
		"max",
		"isDateDisabled",
		"today",
		"locale",
		"weekStartsOn",
		"class",
	);

	// The visible month follows the external value (0.5.0 gap): a writable derived re-derives
	// when `value` changes, while an internal page (setView) holds until the next external change.
	const [view, setView] = createSignal(() => monthOf(props.value ?? props.today));
	const [focus, setFocus] = createSignal(untrack(() => props.value ?? props.today));
	const cellRefs = new Map<IsoDate, HTMLButtonElement>();
	onSettled(() => {
		return () => {
			cellRefs.clear();
		};
	});

	const weekStartsOn = () => props.weekStartsOn ?? 1;
	const localeOf = () => props.locale ?? "en-US";
	const weeks = createMemo(() => monthWeeks(view().year, view().month, weekStartsOn()));
	const title = createMemo(() =>
		new Intl.DateTimeFormat(localeOf(), { month: "long", year: "numeric", timeZone: "UTC" }).format(
			Date.UTC(view().year, view().month - 1, 1),
		),
	);

	const weekdayLabels = createMemo(() => {
		const short = new Intl.DateTimeFormat(localeOf(), { weekday: "short", timeZone: "UTC" });
		const long = new Intl.DateTimeFormat(localeOf(), { weekday: "long", timeZone: "UTC" });
		return Array.from({ length: 7 }, (_, column) => {
			const index = (weekStartsOn() + column) % 7;
			return { short: short.format(WEEK_REFERENCE.at(index) ?? 0), long: long.format(WEEK_REFERENCE.at(index) ?? 0) };
		});
	});

	const dayLabel = createMemo(
		() =>
			new Intl.DateTimeFormat(localeOf(), {
				weekday: "long",
				year: "numeric",
				month: "long",
				day: "numeric",
				timeZone: "UTC",
			}),
	);

	const fullLabel = (iso: IsoDate): string => {
		const parsed = parseIsoDate(iso);
		return parsed ? dayLabel().format(Date.UTC(parsed.year, parsed.month - 1, parsed.day)) : iso;
	};

	const isDisabled = (iso: IsoDate): boolean =>
		(props.min !== undefined && compareIso(iso, props.min) < 0) ||
		(props.max !== undefined && compareIso(iso, props.max) > 0) ||
		(props.isDateDisabled?.(iso) ?? false);

	/** The first selectable date reached by stepping `advance`, or null when none is found. */
	const nextSelectable = (from: IsoDate, advance: (iso: IsoDate) => IsoDate, limit: number): IsoDate | null => {
		let candidate = from;
		for (let step = 0; step < limit; step++) {
			candidate = advance(candidate);
			if (!isDisabled(candidate)) return candidate;
		}
		return null;
	};

	const firstOfWeek = (iso: IsoDate): IsoDate => addDays(iso, -((weekdayOf(iso) - weekStartsOn() + 7) % 7));

	const inWeek = (from: IsoDate, direction: 1 | -1): IsoDate | null => {
		// Home scans forward from the week's start; End scans backward from its end.
		let candidate = direction === 1 ? addDays(firstOfWeek(from), 6) : firstOfWeek(from);
		const step = direction === 1 ? -1 : 1;
		for (let attempt = 0; attempt < 7; attempt++) {
			if (!isDisabled(candidate)) return candidate;
			candidate = addDays(candidate, step);
		}
		return null;
	};

	/** Same day-of-month in the paged month (clamped), then a scan inside that month only. */
	const paged = (from: IsoDate, months: number): IsoDate | null => {
		const direction = months < 0 ? -1 : 1;
		const fromMonth = monthOf(from);
		const shifted = addMonths(formatIsoDate({ year: fromMonth.year, month: fromMonth.month, day: 1 }), months);
		const targetMonth = monthOf(shifted);
		let candidate = addMonths(from, months);
		for (let step = 0; step < 31; step++) {
			if (!isDisabled(candidate)) return candidate;
			const next = addDays(candidate, direction);
			if (!sameMonth(monthOf(next), targetMonth)) return null;
			candidate = next;
		}
		return null;
	};

	const goTo = (target: IsoDate) => {
		setFocus(target);
		if (!sameMonth(monthOf(target), view())) setView(monthOf(target));
		// One explicit sync point: the flush commits the focus/view writes (and any new month's
		// cells, whose refs register during the commit), so the target cell exists and can take
		// focus right here — no queueMicrotask.
		flush();
		focusByKey(cellRefs.get(target));
	};

	const handleKeyDown = (event: KeyboardEvent) => {
		const from = focus();
		let target: IsoDate | null = null;
		if (event.key === "ArrowLeft") target = nextSelectable(from, (iso) => addDays(iso, -1), 62);
		else if (event.key === "ArrowRight") target = nextSelectable(from, (iso) => addDays(iso, 1), 62);
		else if (event.key === "ArrowUp") target = nextSelectable(from, (iso) => addDays(iso, -7), 62);
		else if (event.key === "ArrowDown") target = nextSelectable(from, (iso) => addDays(iso, 7), 62);
		else if (event.key === "PageUp") target = paged(from, event.shiftKey ? -12 : -1);
		else if (event.key === "PageDown") target = paged(from, event.shiftKey ? 12 : 1);
		else if (event.key === "Home") target = inWeek(from, -1);
		else if (event.key === "End") target = inWeek(from, 1);
		if (target === null) return;
		event.preventDefault();
		goTo(target);
	};

	const page = (months: number) => {
		goTo(addMonths(focus(), months));
	};

	const select = (iso: IsoDate) => {
		if (isDisabled(iso)) return;
		setFocus(iso);
		props.onChange?.(iso);
	};

	const cell = (iso: IsoDate) => {
		const parsed = parseIsoDate(iso);
		return (
			<div
				role="gridcell"
				class="calendar-cell"
				aria-selected={props.value != null && props.value === iso ? "true" : undefined}
			>
				<button
					type="button"
					// For row bodies are owners, not tracking scopes (STRICT_READ_UNTRACKED): every
					// reactive read lives inside a JSX attribute expression, which is tracked.
					class={[
						"calendar-day",
						{ out: parsed === null || parsed.month !== view().month, today: iso === props.today },
					]}
					tabindex={iso === focus() ? 0 : -1}
					data-roving={iso === focus() ? "true" : undefined}
					data-date={iso}
					aria-label={fullLabel(iso)}
					aria-disabled={isDisabled(iso) ? "true" : undefined}
					onClick={() => {
						select(iso);
					}}
					ref={(el) => cellRefs.set(iso, el)}
				>
					{parsed?.day ?? ""}
				</button>
			</div>
		);
	};

	return (
		<div {...rest} class={["calendar", props.class]}>
			<div class="calendar-head">
				<Button
					variant="ghost"
					size="sm"
					icon
					label="Previous month"
					onClick={() => {
						page(-1);
					}}
				>
					<IconChevronLeft />
				</Button>
				<span class="calendar-title">{title()}</span>
				<Button
					variant="ghost"
					size="sm"
					icon
					label="Next month"
					onClick={() => {
						page(1);
					}}
				>
					<IconChevronRight />
				</Button>
			</div>
			<div class="calendar-grid" role="grid" aria-label={title()} onKeyDown={handleKeyDown}>
				<div class="calendar-week" role="row">
					<For each={weekdayLabels()}>
						{(label) => (
							<div class="calendar-wd" role="columnheader" aria-label={label.long}>
								{label.short}
							</div>
						)}
					</For>
				</div>
				<For each={weeks()}>
					{(week) => (
						<div class="calendar-week" role="row">
							<For each={week}>{(iso) => cell(iso)}</For>
						</div>
					)}
				</For>
			</div>
		</div>
	);
}
