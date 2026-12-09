import { type JSX, For, Show, createMemo, createSignal, onCleanup, onMount, splitProps } from "solid-js";
import { isServer } from "solid-js/web";
import {
	areaPath,
	formatCompact,
	formatDay,
	formatNumber,
	linePath,
	linearScale,
	nearestIndex,
	fittedTicks,
	niceTicks,
} from "./mini-chart-scale";

export type MiniChartSize = "full" | "compact" | "inline";
export type MiniChartTone =
	| "chart-1"
	| "chart-2"
	| "chart-3"
	| "chart-4"
	| "chart-5"
	| "chart-6"
	| "success"
	| "error"
	| "warning"
	| "info"
	| "neutral";

export type MiniChartPoint = { x: number | Date; y: number };

export type MiniChartSeries = {
	id: string;
	label: string;
	points: readonly MiniChartPoint[];
	/** Defaults to `--chart-n` by series index. Status tones use their `-fg` colour. */
	tone?: MiniChartTone;
	/** "sub" stacks a short band under the main one with its own y scale, sharing x and hover. */
	band?: "main" | "sub";
};

export type MiniChartProps = {
	size?: MiniChartSize;
	series: readonly MiniChartSeries[];
	/** Values in the readout, end labels and data table; also the y ticks when given. */
	formatY?: (value: number) => string;
	/** x labels, readout date and data table. Receives epoch ms. Defaults to a UTC day ("24 nov"). */
	formatX?: (ms: number) => string;
	/** Below this many points per series, a single-point "not enough data" state renders. Default 2. */
	minPoints?: number;
	/** Rendered inside the plot when there are no points at all. */
	empty?: JSX.Element;
	ariaLabel: string;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "children" | "aria-label" | "ref">;

type Projected = {
	id: string;
	label: string;
	band: "main" | "sub";
	color: string;
	xs: number[];
	ys: number[];
};

type Band = { top: number; bottom: number; ticks: number[]; scale: (y: number) => number };

const STATUS_TONES = new Set<MiniChartTone>(["success", "error", "warning", "info", "neutral"]);

const colorFor = (tone: MiniChartTone | undefined, index: number): string => {
	if (tone && STATUS_TONES.has(tone)) return `var(--${tone}-fg)`;
	if (tone) return `var(--${tone})`;
	return `var(--chart-${String((index % 6) + 1)})`;
};

const pct = (value: number): string => `${String(value)}%`;

const toMs = (x: number | Date): number => (typeof x === "number" ? x : x.getTime());

const project = (series: readonly MiniChartSeries[]): Projected[] =>
	series.map((s, index) => {
		const sorted = s.points.map((p) => ({ x: toMs(p.x), y: p.y })).toSorted((a, b) => a.x - b.x);
		return {
			id: s.id,
			label: s.label,
			band: s.band ?? "main",
			color: colorFor(s.tone, index),
			xs: sorted.map((p) => p.x),
			ys: sorted.map((p) => p.y),
		};
	});

// Plot coordinates are percentages (0–100) of the plot box; the main band sits above a stacked sub band.
const MAIN_BOTTOM_STACKED = 66;
const SUB_TOP = 76;
const INLINE_PAD = 8;

// "zero": nice ticks from 0 (full, sub band). "fitted": two ticks hugging the data (compact).
type Domain = "zero" | "fitted";

const buildBand = (ys: number[], top: number, bottom: number, count: number, domain: Domain): Band => {
	const lo = Math.min(...ys);
	const hi = Math.max(...ys);
	if (count === 0) {
		const pad = (bottom - top) * (INLINE_PAD / 100);
		return { top, bottom, ticks: [], scale: linearScale([lo, hi], [bottom - pad, top + pad]) };
	}
	const ticks = domain === "fitted" ? fittedTicks(lo, hi) : niceTicks(Math.min(0, lo), hi, count);
	const first = ticks[0] ?? lo;
	const last = ticks.at(-1) ?? hi;
	return { top, bottom, ticks, scale: linearScale([first, last], [bottom, top]) };
};

export function MiniChart(props: MiniChartProps): JSX.Element {
	const [local, rest] = splitProps(props, [
		"size",
		"series",
		"formatY",
		"formatX",
		"minPoints",
		"empty",
		"ariaLabel",
		"class",
	]);

	const size = () => local.size ?? "full";
	const formatX = (ms: number) => (local.formatX ?? formatDay)(ms);
	const formatValue = (y: number) => (local.formatY ?? formatNumber)(y);
	const formatTick = (y: number) => (local.formatY ?? formatCompact)(y);

	const series = createMemo(() => project(local.series));
	const pointCount = createMemo(() => series().reduce((n, s) => n + s.xs.length, 0));
	const isTrend = createMemo(() => series().some((s) => s.xs.length >= (local.minPoints ?? 2)));
	const hasSub = createMemo(() => series().some((s) => s.band === "sub" && s.xs.length > 0));
	// Overlapping fills muddy each other, so a band shared by 2+ series draws lines only.
	const bandSize = createMemo(() => {
		const plotted = series().filter((s) => s.xs.length > 0);
		return {
			main: plotted.filter((s) => s.band === "main").length,
			sub: plotted.filter((s) => s.band === "sub").length,
		};
	});
	const filled = (s: Projected) => size() !== "inline" && bandSize()[s.band] < 2;

	const slots = createMemo(() => [...new Set(series().flatMap((s) => s.xs))].toSorted((a, b) => a - b));
	const xScale = createMemo(() => {
		const all = slots();
		return linearScale([all.at(0) ?? 0, all.at(-1) ?? 0], [0, 100]);
	});

	const bands = createMemo(() => {
		const inline = size() === "inline";
		const mainYs = series().flatMap((s) => (s.band === "main" ? s.ys : []));
		const subYs = series().flatMap((s) => (s.band === "sub" ? s.ys : []));
		const mainBottom = hasSub() ? MAIN_BOTTOM_STACKED : 100;
		const mainCount = inline ? 0 : size() === "full" ? 3 : 2;
		return {
			main: buildBand(
				mainYs.length > 0 ? mainYs : [0],
				0,
				mainBottom,
				mainCount,
				size() === "full" ? "zero" : "fitted",
			),
			sub: buildBand(subYs.length > 0 ? subYs : [0], SUB_TOP, 100, inline ? 0 : 2, "zero"),
		};
	});

	const yFor = (s: Projected, y: number) => (s.band === "sub" ? bands().sub.scale(y) : bands().main.scale(y));
	const coords = (s: Projected) => s.xs.map((x, i): [number, number] => [xScale()(x), yFor(s, s.ys[i] ?? 0)]);

	const [active, setActive] = createSignal<number | null>(null);
	const [pinned, setPinned] = createSignal(false);
	const [viaKeyboard, setViaKeyboard] = createSignal(false);
	let root_ref: HTMLDivElement | undefined;

	const clear = () => {
		setActive(null);
		setPinned(false);
	};

	const indexAt = (event: PointerEvent): number => {
		const plot = event.currentTarget;
		if (!(plot instanceof HTMLElement)) return 0;
		const rect = plot.getBoundingClientRect();
		const fraction = rect.width > 0 ? Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)) : 0;
		return nearestIndex(slots(), xScale().invert(fraction * 100));
	};

	const onPointerMove = (event: PointerEvent) => {
		if (pinned() && event.pointerType !== "touch") return;
		setViaKeyboard(false);
		setActive(indexAt(event));
	};

	const onPointerDown = (event: PointerEvent) => {
		if (event.pointerType === "mouse") return;
		setViaKeyboard(false);
		setActive(indexAt(event));
		setPinned(true);
	};

	const onPointerLeave = () => {
		if (!pinned()) setActive(null);
	};

	const onKeyDown = (event: KeyboardEvent) => {
		const last = slots().length - 1;
		const current = active();
		const step: Partial<Record<string, () => number>> = {
			ArrowRight: () => (current === null ? 0 : Math.min(last, current + 1)),
			ArrowLeft: () => (current === null ? last : Math.max(0, current - 1)),
			Home: () => 0,
			End: () => last,
		};
		if (event.key === "Escape") {
			clear();
			return;
		}
		const next = step[event.key];
		if (!next || last < 0) return;
		event.preventDefault();
		setViaKeyboard(true);
		setActive(next());
	};

	const onOutsidePointer = (event: PointerEvent) => {
		if (!pinned() || !root_ref) return;
		if (event.target instanceof Node && root_ref.contains(event.target)) return;
		clear();
	};

	onMount(() => {
		document.addEventListener("pointerdown", onOutsidePointer);
	});
	onCleanup(() => {
		if (isServer) return;
		document.removeEventListener("pointerdown", onOutsidePointer);
	});

	const hover = createMemo(() => {
		const index = active();
		if (index === null) return null;
		const x = slots().at(index);
		if (x === undefined) return null;
		const rows = series().flatMap((s) => {
			const i = nearestIndex(s.xs, x);
			const sx = s.xs.at(i);
			const sy = s.ys.at(i);
			if (sx === undefined || sy === undefined) return [];
			return [{ series: s, x: xScale()(sx), y: yFor(s, sy), value: sy }];
		});
		return { x, left: xScale()(x), rows };
	});

	const readoutText = () => {
		const h = hover();
		if (!h) return "";
		return [formatX(h.x), ...h.rows.map((row) => `${formatValue(row.value)} ${row.series.label}`)].join(", ");
	};

	const rootClass = () =>
		["mini-chart", `mini-chart-${size()}`, hasSub() && "mini-chart-stacked", local.class].filter(Boolean).join(" ");

	const xLabels = createMemo(() => {
		if (size() === "inline") return [];
		const all = slots();
		const first = all.at(0);
		const last = all.at(-1);
		if (first === undefined || last === undefined) return [];
		const start = { text: formatX(first), class: "mini-chart-x-start" };
		const end = { text: formatX(last), class: "mini-chart-x-end" };
		if (size() !== "full" || all.length < 3) return [start, end];
		return [start, { text: formatX(xScale().invert(50)), class: "mini-chart-x-mid" }, end];
	});

	const singlePoint = createMemo(() => {
		const s = series().find((candidate) => candidate.xs.length > 0);
		const x = s?.xs.at(-1);
		const y = s?.ys.at(-1);
		if (!s || x === undefined || y === undefined) return null;
		return { series: s, x, y };
	});

	return (
		<div ref={(el) => (root_ref = el)} class={rootClass()} {...rest}>
			<Show when={size() !== "inline" && series().length >= 2}>
				<div class="mini-chart-legend" aria-hidden="true">
					<For each={series()}>
						{(s) => (
							<span class="mini-chart-legend-item">
								<i class="mini-chart-swatch" style={{ "--mini-chart-c": s.color }} />
								{s.label}
							</span>
						)}
					</For>
				</div>
			</Show>
			<div class="mini-chart-frame">
				<Show
					when={pointCount() > 0}
					fallback={
						<div class="mini-chart-plot mini-chart-plot-empty" role="img" aria-label={local.ariaLabel}>
							<div class="mini-chart-msg">{local.empty ?? <b>no data</b>}</div>
						</div>
					}
				>
					<Show
						when={isTrend()}
						fallback={
							<div class="mini-chart-plot" role="img" aria-label={local.ariaLabel}>
								<Show when={singlePoint()}>
									{(point) => (
										<>
											{/* the lone point sits at the right (latest) edge, clear of the top-left message */}
											<span
												class="mini-chart-pin"
												style={{ "--mini-chart-c": point().series.color, left: "calc(100% - 12px)", top: "50%" }}
											/>
											<div class="mini-chart-msg mini-chart-msg-single">
												<b>
													{formatValue(point().y)} {point().series.label} · {formatX(point().x)}
												</b>
												<span>not enough data for a trend</span>
											</div>
										</>
									)}
								</Show>
							</div>
						}
					>
						<div
							class="mini-chart-plot"
							role="group"
							aria-roledescription="chart"
							aria-label={local.ariaLabel}
							tabindex="0"
							data-active={hover() ? "" : undefined}
							onPointerMove={onPointerMove}
							onPointerDown={onPointerDown}
							onPointerLeave={onPointerLeave}
							onKeyDown={onKeyDown}
							onBlur={() => {
								if (!pinned()) setActive(null);
							}}
						>
							<For each={bands().main.ticks}>
								{(tick) => (
									<>
										<span class="mini-chart-grid" style={{ top: pct(bands().main.scale(tick)) }} />
										<span class="mini-chart-y" aria-hidden="true" style={{ top: pct(bands().main.scale(tick)) }}>
											{formatTick(tick)}
										</span>
									</>
								)}
							</For>
							<Show when={hasSub()}>
								<span class="mini-chart-band-base" style={{ top: pct(MAIN_BOTTOM_STACKED) }} />
								<For
									each={series()
										.filter((s) => s.band === "sub")
										.slice(0, 1)}
								>
									{(s) => (
										<span class="mini-chart-band-label" aria-hidden="true" style={{ "--mini-chart-c": s.color }}>
											{s.label}
										</span>
									)}
								</For>
								<For each={bands().sub.ticks}>
									{(tick) => (
										<>
											<Show when={bands().sub.scale(tick) < 100}>
												<span class="mini-chart-grid" style={{ top: pct(bands().sub.scale(tick)) }} />
											</Show>
											<span
												class="mini-chart-y mini-chart-y-sub"
												aria-hidden="true"
												style={{
													top: pct(bands().sub.scale(tick)),
													"--mini-chart-c": series().find((s) => s.band === "sub")?.color,
												}}
											>
												{formatTick(tick)}
											</span>
										</>
									)}
								</For>
							</Show>
							<svg class="mini-chart-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
								<For each={series()}>
									{(s) => (
										<g style={{ "--mini-chart-c": s.color }}>
											<Show when={filled(s)}>
												<path
													class="mini-chart-area"
													d={areaPath(coords(s), s.band === "sub" ? 100 : bands().main.bottom)}
												/>
											</Show>
											<path class="mini-chart-line" d={linePath(coords(s))} />
										</g>
									)}
								</For>
							</svg>
							<Show when={size() !== "inline"}>
								<For each={series()}>
									{(s) => (
										<Show when={s.ys.length > 0}>
											<span
												class="mini-chart-end"
												aria-hidden="true"
												style={{ top: pct(yFor(s, s.ys.at(-1) ?? 0)), "--mini-chart-c": s.color }}
											>
												{formatValue(s.ys.at(-1) ?? 0)}
											</span>
										</Show>
									)}
								</For>
								<For each={xLabels()}>
									{(label) => (
										<span class={`mini-chart-x ${label.class}`} aria-hidden="true">
											{label.text}
										</span>
									)}
								</For>
							</Show>
							<Show when={hover()}>
								{(h) => (
									<>
										<span class="mini-chart-crosshair" style={{ left: pct(h().left) }} />
										<For each={h().rows}>
											{(row) => (
												<span
													class="mini-chart-marker"
													style={{ left: pct(row.x), top: pct(row.y), "--mini-chart-c": row.series.color }}
												/>
											)}
										</For>
										<div
											class="mini-chart-readout tooltip-surface"
											classList={{ "mini-chart-readout-flip": h().left > 50 }}
											style={{ left: pct(h().left) }}
											aria-hidden="true"
											data-pinned={pinned() ? "" : undefined}
										>
											<em class="mini-chart-readout-x">{formatX(h().x)}</em>
											<For each={h().rows}>
												{(row) => (
													<span class="mini-chart-readout-row">
														<i class="mini-chart-swatch" style={{ "--mini-chart-c": row.series.color }} />
														{formatValue(row.value)} {row.series.label}
													</span>
												)}
											</For>
										</div>
									</>
								)}
							</Show>
							<span class="mini-chart-live" aria-live="polite">
								{viaKeyboard() ? readoutText() : ""}
							</span>
						</div>
					</Show>
				</Show>
			</div>
			<Show when={pointCount() > 0}>
				<div class="mini-chart-table-wrap">
					<table class="mini-chart-table">
						<caption>{local.ariaLabel}</caption>
						<thead>
							<tr>
								<th scope="col">date</th>
								<For each={series()}>{(s) => <th scope="col">{s.label}</th>}</For>
							</tr>
						</thead>
						<tbody>
							<For each={slots()}>
								{(x) => (
									<tr>
										<th scope="row">{formatX(x)}</th>
										<For each={series()}>
											{(s) => {
												const i = s.xs.indexOf(x);
												return <td>{i === -1 ? "–" : formatValue(s.ys[i] ?? 0)}</td>;
											}}
										</For>
									</tr>
								)}
							</For>
						</tbody>
					</table>
				</div>
			</Show>
		</div>
	);
}
