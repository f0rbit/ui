import { For, createMemo, createSignal, flush, omit, onSettled, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { addDays, compareIso, parseIsoDate, type IsoDate, weekdayOf } from "./calendar-date";
import { focusByKey } from "./focus";
import { heatmapWeeks, isOutsideRange, levelOf, quantileThresholds } from "./heatmap-model";

export type CalendarHeatmapProps = {
	/** Counts per date; a missing date counts 0 (the empty level). */
	values: Readonly<Record<IsoDate, number>>;
	/** First day of the range (inclusive); columns extend to the enclosing week's start. */
	start: IsoDate;
	/** Last day of the range (inclusive); columns extend to the enclosing week's end. */
	end: IsoDate;
	/** Accessible name of the grid AND the unit of the default value text ("12 runs"). */
	label: string;
	/** Ascending level thresholds; default: floor-method quantiles of the non-zero values, 4 levels. */
	thresholds?: readonly number[];
	/** First day of the week: 0 = Sunday, 1 = Monday (default 1). */
	weekStartsOn?: 0 | 1;
	/** BCP 47 tag for weekday/month/date names. Fixed default so SSR and hydration agree. */
	locale?: string;
	/** The value text in the readout and each cell's aria-label ("12 runs"). */
	formatValue?: (value: number, date: IsoDate) => string;
	onSelect?: (date: IsoDate) => void;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "onSelect" | "values" | "start" | "end" | "label">;

type HeatCell = { date: IsoDate; level: number; outside: boolean; label: string };
type HeatGrid = {
	rows: readonly (readonly HeatCell[])[];
	columns: number;
	months: readonly { col: number; name: string }[];
};

/** 2026-12-13 is a Sunday; the array covers Sunday…Saturday in UTC (same trick as Calendar). */
const WEEK_REFERENCE = Array.from({ length: 7 }, (_day, i) => Date.UTC(2026, 11, 13 + i));
const LEGEND_LEVELS = [0, 1, 2, 3, 4] as const;

export function CalendarHeatmap(props: CalendarHeatmapProps) {
	const rest = omit(
		props,
		"values",
		"start",
		"end",
		"label",
		"thresholds",
		"weekStartsOn",
		"locale",
		"formatValue",
		"onSelect",
		"class",
	);

	const weekStartsOn = () => props.weekStartsOn ?? 1;
	const localeOf = () => props.locale ?? "en-US";

	// The roving tab stop starts on the most recent day; hover drives the readout when present.
	const [focus, setFocus] = createSignal(untrack(() => props.end));
	const [hovered, setHovered] = createSignal<IsoDate | null>(null);
	const cellRefs = new Map<IsoDate, HTMLButtonElement>();
	onSettled(() => {
		return () => {
			cellRefs.clear();
		};
	});

	const valueText = (value: number, iso: IsoDate): string =>
		props.formatValue?.(value, iso) ?? (value === 0 ? `No ${props.label}` : `${String(value)} ${props.label}`);

	const dateOf = (iso: IsoDate): string => {
		const parsed = parseIsoDate(iso);
		return parsed
			? new Intl.DateTimeFormat(localeOf(), {
					weekday: "long",
					year: "numeric",
					month: "long",
					day: "numeric",
					timeZone: "UTC",
				}).format(Date.UTC(parsed.year, parsed.month - 1, parsed.day))
			: iso;
	};

	// Everything the cells render is computed here, in one tracked memo, so the row callbacks
	// only touch plain data (STRICT_READ_UNTRACKED) and server and client agree byte for byte.
	const grid = createMemo<HeatGrid>(() => {
		const thresholds = props.thresholds ?? quantileThresholds(props.values, 4);
		const weekColumns = heatmapWeeks(props.start, props.end, weekStartsOn());
		const makeCell = (date: IsoDate): HeatCell => {
			const value = props.values[date] ?? 0;
			const outside = isOutsideRange(date, props.start, props.end);
			return {
				date,
				level: outside ? 0 : levelOf(value, thresholds),
				outside,
				label: `${valueText(value, date)} on ${dateOf(date)}`,
			};
		};
		// APG data grid: rows are weekdays, cells are days — the week columns transpose into
		// seven weekday rows, one cell per week.
		const rows: HeatCell[][] = Array.from({ length: 7 }, () => []);
		weekColumns.forEach((week) => {
			week.forEach((date, day) => {
				rows.at(day)?.push(makeCell(date));
			});
		});
		return {
			rows,
			columns: weekColumns.length,
			// One label per month, on the week column that contains its 1st.
			months: weekColumns.flatMap((week, column) => {
				const firstOfMonth = week.find((date) => parseIsoDate(date)?.day === 1);
				const parsed = parseIsoDate(firstOfMonth ?? "");
				if (!parsed) return [];
				const name = new Intl.DateTimeFormat(localeOf(), { month: "short", timeZone: "UTC" }).format(
					Date.UTC(parsed.year, parsed.month - 1, parsed.day),
				);
				return [{ col: column, name }];
			}),
		};
	});

	const weekdayLabels = createMemo(() => {
		const short = new Intl.DateTimeFormat(localeOf(), { weekday: "short", timeZone: "UTC" });
		const long = new Intl.DateTimeFormat(localeOf(), { weekday: "long", timeZone: "UTC" });
		return Array.from({ length: 7 }, (_day, column) => {
			const index = (weekStartsOn() + column) % 7;
			return { short: short.format(WEEK_REFERENCE.at(index) ?? 0), long: long.format(WEEK_REFERENCE.at(index) ?? 0) };
		});
	});

	const readout = createMemo(() => {
		const iso = hovered() ?? focus();
		const value = props.values[iso] ?? 0;
		return { value: valueText(value, iso), date: dateOf(iso) };
	});

	const clamp = (iso: IsoDate): IsoDate =>
		compareIso(iso, props.start) < 0 ? props.start : compareIso(iso, props.end) > 0 ? props.end : iso;

	const firstOfWeek = (iso: IsoDate): IsoDate => addDays(iso, -((weekdayOf(iso) - weekStartsOn() + 7) % 7));

	const goTo = (target: IsoDate) => {
		const clamped = clamp(target);
		if (clamped === focus()) return;
		setFocus(clamped);
		// One explicit sync point, as in Calendar: the flush commits the tab stop write so the
		// target cell exists, then it takes focus and the scroller reveals it.
		flush();
		const targetCell = cellRefs.get(clamped);
		if (targetCell) {
			focusByKey(targetCell);
			targetCell.scrollIntoView({ block: "nearest", inline: "nearest" });
		}
	};

	const handleKeyDown = (event: KeyboardEvent) => {
		const from = focus();
		let target: IsoDate | null = null;
		if (event.key === "ArrowLeft") target = addDays(from, -1);
		else if (event.key === "ArrowRight") target = addDays(from, 1);
		else if (event.key === "ArrowUp") target = addDays(from, -7);
		else if (event.key === "ArrowDown") target = addDays(from, 7);
		else if (event.key === "PageUp") target = addDays(from, -28);
		else if (event.key === "PageDown") target = addDays(from, 28);
		else if (event.key === "Home") target = firstOfWeek(from);
		else if (event.key === "End") target = addDays(firstOfWeek(from), 6);
		if (target === null) return;
		event.preventDefault();
		goTo(target);
	};

	const select = (iso: IsoDate) => {
		setFocus(iso);
		props.onSelect?.(iso);
	};

	const renderCell = (cell: HeatCell) =>
		cell.outside ? (
			<div role="gridcell" class={["calendar-heatmap-day", "calendar-heatmap-void"]} data-date={cell.date} />
		) : (
			<button
				type="button"
				role="gridcell"
				class={["calendar-heatmap-day", `calendar-heatmap-l${String(cell.level)}`]}
				tabindex={cell.date === focus() ? 0 : -1}
				data-roving={cell.date === focus() ? "true" : undefined}
				data-date={cell.date}
				aria-label={cell.label}
				onClick={() => {
					select(cell.date);
				}}
				onMouseEnter={() => {
					setHovered(cell.date);
				}}
				onMouseLeave={() => {
					setHovered((current) => (current === cell.date ? null : current));
				}}
				ref={(el) => cellRefs.set(cell.date, el)}
			/>
		);

	return (
		<div {...rest} class={["calendar-heatmap", props.class]}>
			<div class="calendar-heatmap-body">
				<div class="calendar-heatmap-weekdays" aria-hidden="true">
					<For each={weekdayLabels()}>{(day) => <span class="calendar-heatmap-weekday">{day.short}</span>}</For>
				</div>
				<div class="calendar-heatmap-scroll">
					<div class="calendar-heatmap-months" aria-hidden="true">
						<For each={grid().months}>
							{(month) => (
								<span class="calendar-heatmap-month" style={{ "--heatmap-col": String(month.col) }}>
									{month.name}
								</span>
							)}
						</For>
					</div>
					<div
						class="calendar-heatmap-weeks"
						role="grid"
						aria-label={props.label}
						style={{ "--heatmap-cols": String(grid().columns) }}
						onKeyDown={handleKeyDown}
					>
						<For each={grid().rows}>
							{(week) => (
								<div class="calendar-heatmap-week" role="row">
									<For each={week}>{(entry) => renderCell(entry)}</For>
								</div>
							)}
						</For>
					</div>
				</div>
			</div>
			<div class="calendar-heatmap-foot">
				<span class="calendar-heatmap-readout">
					<b>{readout().value}</b> on {readout().date}
				</span>
				<span class="calendar-heatmap-legend" aria-hidden="true">
					less
					<span class="calendar-heatmap-legend-swatches">
						{LEGEND_LEVELS.map((level) => (
							<i class={["calendar-heatmap-day", `calendar-heatmap-l${String(level)}`]} />
						))}
					</span>
					more
				</span>
			</div>
		</div>
	);
}
