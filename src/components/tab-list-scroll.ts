/** Hidden-tab edges of a scrollable tablist: which sides have tabs you cannot see. */
export type TabOverflowEdges = "start" | "end" | "both";

/** Geometry snapshot of a scrollable tablist. */
export type TabListMetrics = {
	scroll_left: number;
	scroll_width: number;
	client_width: number;
};

/**
 * Which edge(s) of the tablist currently hide tabs, with a 1px tolerance so
 * sub-pixel scroll offsets and fractional overflow read as no overflow.
 */
export function overflowEdges({
	scroll_left,
	scroll_width,
	client_width,
}: TabListMetrics): TabOverflowEdges | undefined {
	const maxScroll = scroll_width - client_width;
	if (maxScroll <= 1) return undefined;
	const start = scroll_left > 1;
	const end = scroll_left < maxScroll - 1;
	return start && end ? "both" : start ? "start" : end ? "end" : undefined;
}

/** Metrics of the tab to reveal, in the owning tablist's coordinate space. */
export type TabMetrics = {
	/** The tab's offsetLeft within the tablist. */
	start: number;
	/** The tab's offsetWidth. */
	size: number;
	/** The tablist's current scrollLeft. */
	scroll_left: number;
	/** The tablist's clientWidth. */
	viewport: number;
};

/**
 * The smallest scrollLeft that fully shows the tab in the viewport: a no-op when it
 * already fits, otherwise flushes its left (tab left of the viewport) or right
 * (tab right of the viewport) edge against the viewport. Never scrolls the page.
 */
export function nearestScrollLeft({ start, size, scroll_left, viewport }: TabMetrics): number {
	const end = start + size;
	if (start >= scroll_left && end <= scroll_left + viewport) return Math.max(0, scroll_left);
	if (start < scroll_left) return Math.max(0, start);
	return Math.max(0, end - viewport);
}
