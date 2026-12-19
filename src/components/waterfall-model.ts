/**
 * Pure model for Waterfall's treegrid. The axis maths is NOT here: geometry
 * wraps `spanPercent` from time-axis.ts, and ticks/labels come from
 * `durationTicks`/`formatDuration` (plan amendment 2026-12-19 — the axis is
 * shared from day one). No DOM access, safe during SSR.
 */

import { axisPercent, spanPercent, type TimeRange } from "./time-axis";
import { flattenVisible } from "./tree-flatten";

export type WaterfallTone = "default" | "success" | "error" | "warning" | "info";

export type WaterfallSpan<T = unknown> = {
	id: string;
	label: string;
	/** Start in ms — an absolute instant or a trace-relative time (TimeRange's unit). */
	start: number;
	/** Length in ms. */
	duration: number;
	tone?: WaterfallTone;
	children?: WaterfallSpan<T>[];
	data?: T;
};

/** ARIA metadata every visible row needs, plus the span itself. */
export type WaterfallRow<T = unknown> = {
	span: WaterfallSpan<T>;
	/** 0-based depth; `aria-level` is level + 1. */
	level: number;
	/** 1-based among siblings. */
	posinset: number;
	setsize: number;
	parentId: string | null;
	hasChildren: boolean;
};

export type SpanMeta = {
	level: number;
	posinset: number;
	setsize: number;
	parentId: string | null;
	hasChildren: boolean;
};

/**
 * `min start → max end` over every span, nested included — the default zoom
 * range. Empty input is the flat domain `[0, 0]` (axisPercent clamps it).
 */
export function defaultRange<T>(spans: readonly WaterfallSpan<T>[]): TimeRange {
	let lo = Number.POSITIVE_INFINITY;
	let hi = Number.NEGATIVE_INFINITY;
	const walk = (nodes: readonly WaterfallSpan<T>[]): void => {
		for (const node of nodes) {
			lo = Math.min(lo, node.start);
			hi = Math.max(hi, node.start + node.duration);
			if (node.children) walk(node.children);
		}
	};
	walk(spans);
	return lo === Number.POSITIVE_INFINITY ? [0, 0] : [lo, hi];
}

/** A span's placement as percents: `start`/`size` from spanPercent plus the label edge. */
export type SpanGeometry = { start: number; size: number; end: number };

/**
 * A span's bar geometry within `range` — a thin wrapper over spanPercent. Null
 * means fully outside (or zero length inside): the consumer skips the bar.
 */
export function spanGeometry<T>(span: WaterfallSpan<T>, range: TimeRange): SpanGeometry | null {
	const geometry = spanPercent([span.start, span.start + span.duration], range);
	if (!geometry) return null;
	return { ...geometry, end: axisPercent(span.start + span.duration, range) };
}

/** Structural ARIA metadata for every span (visible or not), keyed by id. First id wins. */
export function spanIndex<T>(spans: readonly WaterfallSpan<T>[]): Map<string, SpanMeta> {
	const index = new Map<string, SpanMeta>();
	const walk = (nodes: readonly WaterfallSpan<T>[], level: number, parent_id: string | null): void => {
		nodes.forEach((node, i) => {
			if (!index.has(node.id)) {
				index.set(node.id, {
					level,
					posinset: i + 1,
					setsize: nodes.length,
					parentId: parent_id,
					hasChildren: (node.children?.length ?? 0) > 0,
				});
			}
			if (node.children) walk(node.children, level + 1, node.id);
		});
	};
	walk(spans, 0, null);
	return index;
}

/** The currently visible rows in draw order — flattenVisible joined with spanIndex. */
export function spanRows<T>(spans: readonly WaterfallSpan<T>[], expanded: readonly string[]): WaterfallRow<T>[] {
	const index = spanIndex(spans);
	const byId = new Map<string, WaterfallSpan<T>>();
	const collect = (nodes: readonly WaterfallSpan<T>[]): void => {
		for (const node of nodes) {
			if (!byId.has(node.id)) byId.set(node.id, node);
			if (node.children) collect(node.children);
		}
	};
	collect(spans);
	return flattenVisible(spans, expanded, null).flatMap((row) => {
		const span = byId.get(row.id);
		const meta = index.get(row.id);
		if (!span || !meta) return [];
		return [{ span, ...meta }];
	});
}
