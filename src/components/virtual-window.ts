/**
 * Pure windowing maths shared by DataTable, LogViewer and Waterfall (AD2).
 * Fixed px row heights make the window a pure function of scrollTop, so SSR
 * renders a deterministic window, tests need no layout, and there is no
 * ResizeObserver. No DOM access, safe to call during SSR.
 */

export type VirtualWindowArgs = {
	/** Current scroll offset in px */
	scrollTop: number;
	/** Viewport height in px */
	height: number;
	/** Fixed row height in px */
	rowHeight: number;
	/** Total row count */
	count: number;
	/** Extra rows rendered on each side of the visible band (default 3) */
	overscan?: number;
};

export type VirtualWindow = {
	/** First rendered row index, inclusive */
	start: number;
	/** One past the last rendered row index, exclusive */
	end: number;
	/** Spacer height above the window in px */
	padTop: number;
	/** Spacer height below the window in px */
	padBottom: number;
};

export type RevealArgs = {
	/** Current scroll offset in px */
	scrollTop: number;
	/** Viewport height in px */
	height: number;
	/** Fixed row height in px */
	rowHeight: number;
	/** Total row count */
	count: number;
};

const DEFAULT_OVERSCAN = 3;

const clamp = (value: number, lo: number, hi: number): number => Math.max(lo, Math.min(value, hi));

/**
 * The row band to render for a scroll offset: rows [start, end) with spacer
 * heights padTop/padBottom around them. The result is always within
 * [0, count], whatever the inputs: count 0 gives an empty window, and a
 * scrollTop past the end clamps to the last rows.
 */
export function virtualWindow(args: VirtualWindowArgs): VirtualWindow {
	const count = Math.max(0, args.count);
	const scrollTop = Math.max(0, args.scrollTop);
	const height = Math.max(0, args.height);
	const overscan = args.overscan ?? DEFAULT_OVERSCAN;
	if (count === 0 || !(args.rowHeight > 0)) return { start: 0, end: 0, padTop: 0, padBottom: 0 };

	const first = clamp(Math.floor(scrollTop / args.rowHeight), 0, count);
	const last = clamp(Math.ceil((scrollTop + height) / args.rowHeight), 0, count);
	const start = Math.max(0, first - overscan);
	const end = Math.min(count, last + overscan);
	return { start, end, padTop: start * args.rowHeight, padBottom: (count - end) * args.rowHeight };
}

/** Largest valid scrollTop: the content height minus one viewport. Never negative. */
export function maxScrollTop(count: number, row_height: number, height: number): number {
	return Math.max(0, count * row_height - height);
}

/**
 * Scroll offset that makes row `index` fully visible: the current offset when
 * the row is already on screen, the row's top when it sits above the viewport,
 * and bottom - height when it sits below. Clamped to the valid range.
 */
export function scrollTopToReveal(index: number, args: RevealArgs): number {
	const rowTop = index * args.rowHeight;
	const rowBottom = rowTop + args.rowHeight;
	const viewTop = Math.max(0, args.scrollTop);
	const viewBottom = viewTop + Math.max(0, args.height);
	const target = rowTop < viewTop ? rowTop : rowBottom > viewBottom ? rowBottom - args.height : viewTop;
	return clamp(target, 0, maxScrollTop(args.count, args.rowHeight, args.height));
}
