import { tokens } from "../styles/tokens";

export type AnchorSide = "top" | "bottom";
export type AnchorAlign = "start" | "end" | "center";

export type AnchorRect = {
	top: number;
	bottom: number;
	left: number;
	right: number;
	width: number;
	height: number;
};

export type AnchorSize = { width: number; height: number };

export type AnchorPlacement = {
	top: number;
	left: number;
	side: AnchorSide;
	availableHeight: number;
};

export type PlaceInput = {
	trigger: AnchorRect;
	panel: AnchorSize;
	viewport: AnchorSize;
	side: AnchorSide;
	align: AnchorAlign;
	gap: number;
	avoidCollisions: boolean;
	/**
	 * Whether a side flip may happen when the preferred side doesn't fit and the other does.
	 * Defaults to `avoidCollisions`; `false` keeps the requested side while horizontal clamping
	 * and the availableHeight cap still apply (DatePicker's `keepSide`).
	 */
	flip?: boolean;
};

/**
 * Pure placement maths for an anchored panel. spaceBelow/spaceAbove reserve two gaps around the
 * trigger row. A flip only happens when the preferred side doesn't fit and the other does; when
 * neither fits the preferred side is kept and the CSS `max-height` cap (availableHeight) makes the
 * panel scroll.
 */
export function place(input: PlaceInput): AnchorPlacement {
	const space = (side: AnchorSide): number => {
		const raw =
			side === "bottom"
				? input.viewport.height - input.trigger.bottom - 2 * input.gap
				: input.trigger.top - 2 * input.gap;
		return Math.max(0, raw);
	};

	let side = input.side;
	const preferredSpace = space(input.side);
	const otherSpace = space(input.side === "bottom" ? "top" : "bottom");
	const preferredFits = input.panel.height <= preferredSpace;
	const otherFits = input.panel.height <= otherSpace;
	if ((input.flip ?? input.avoidCollisions) && !preferredFits && otherFits)
		side = input.side === "bottom" ? "top" : "bottom";

	const chosenSpace = side === input.side ? preferredSpace : otherSpace;
	const availableHeight = input.panel.height <= chosenSpace ? chosenSpace : Math.max(0, chosenSpace - input.gap);

	const top =
		side === "bottom"
			? input.trigger.bottom + input.gap
			: input.trigger.top - input.gap - Math.min(input.panel.height, availableHeight);

	let left =
		input.align === "start"
			? input.trigger.left
			: input.align === "end"
				? input.trigger.right - input.panel.width
				: input.trigger.left + (input.trigger.width - input.panel.width) / 2;
	if (input.avoidCollisions) {
		const max = input.viewport.width - input.panel.width - input.gap;
		left = max < input.gap ? input.gap : Math.min(Math.max(left, input.gap), max);
	}

	return { top, left, side, availableHeight };
}

/** "0.25rem" → 4 at a 16px root. */
export function remToPx(value: string, root_px: number): number {
	if (!value.endsWith("rem")) return 0;
	const parsed = Number.parseFloat(value.slice(0, -3));
	return Number.isFinite(parsed) ? parsed * root_px : 0;
}

const rootFontSize = (): number => {
	if (typeof document === "undefined") return 16;
	const parsed = Number.parseFloat(
		document.documentElement.style.fontSize || getComputedStyle(document.documentElement).fontSize,
	);
	return Number.isFinite(parsed) ? parsed : 16;
};

export type AnchorPanelOptions = {
	side: AnchorSide;
	align: AnchorAlign;
	avoidCollisions: boolean;
	/**
	 * Choose the side on the first placement and keep it until close: later updates pass
	 * `flip: false` with the first resolved side, so a height change (DatePicker paging months)
	 * can never flip the panel under the pointer. Horizontal clamping and the height cap remain.
	 */
	keepSide?: boolean;
};

/**
 * Anything with a screen rect can anchor a panel: an element, or a virtual target like
 * ContextMenu's pointer rect. Element-only assumptions stay out of `anchorPanel`.
 */
export type AnchorTarget = {
	getBoundingClientRect(): DOMRect;
};

/**
 * Moves an open panel into the top layer (Popover API) and pins it to the trigger with viewport
 * coordinates, so no ancestor's overflow, transform, container-type or z-index can clip it. Returns
 * undefined when the browser has no Popover API — the panel then keeps today's CSS fallback.
 */
export function anchorPanel(
	trigger: AnchorTarget,
	panel: HTMLElement,
	options: AnchorPanelOptions,
): (() => void) | undefined {
	if (typeof panel.showPopover !== "function") return undefined;

	panel.setAttribute("popover", "manual");
	panel.showPopover();

	const gap = remToPx(tokens.light["--space-xs"], rootFontSize());
	let kept_side: AnchorSide | undefined;
	let placed: DOMRect | undefined;
	let stale = false;
	let held: HTMLElement | undefined;

	const update = () => {
		// A removed or display:none element measures 0,0: keep the last position instead. A hidden
		// trigger is still placed once, so a panel opened that way doesn't go unpositioned.
		if (trigger instanceof Element && (!trigger.isConnected || (placed && trigger.getClientRects().length === 0)))
			return;
		const rect = trigger.getBoundingClientRect();
		placed = rect;
		stale = false;
		// --anchor-width feeds the dropdown's min-width, so it must be set before the panel is measured.
		panel.style.setProperty("--anchor-width", `${String(rect.width)}px`);
		const panelRect = panel.getBoundingClientRect();
		const placement = place({
			trigger: {
				top: rect.top,
				bottom: rect.bottom,
				left: rect.left,
				right: rect.right,
				width: rect.width,
				height: rect.height,
			},
			panel: { width: panelRect.width, height: panelRect.height },
			viewport: { width: window.innerWidth, height: window.innerHeight },
			side: options.keepSide && kept_side !== undefined ? kept_side : options.side,
			align: options.align,
			gap,
			avoidCollisions: options.avoidCollisions,
			flip: options.keepSide && kept_side !== undefined ? false : undefined,
		});
		kept_side ??= placement.side;
		panel.style.top = `${String(placement.top)}px`;
		panel.style.left = `${String(placement.left)}px`;
		panel.dataset.side = placement.side;
		if (options.avoidCollisions)
			panel.style.setProperty("--anchor-available-height", `${String(placement.availableHeight)}px`);
		const hidden = rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth;
		if (hidden) panel.dataset.anchorHidden = "";
		else delete panel.dataset.anchorHidden;
	};

	const moved = () => {
		const rect = trigger.getBoundingClientRect();
		return (
			rect.top !== placed?.top ||
			rect.left !== placed.left ||
			rect.width !== placed.width ||
			rect.height !== placed.height
		);
	};

	// Scroll, window resize and panel resize can change the placement with the trigger's rect unchanged.
	const invalidate = () => {
		stale = true;
	};

	const observer = typeof ResizeObserver === "function" ? new ResizeObserver(invalidate) : undefined;
	observer?.observe(panel);
	window.addEventListener("scroll", invalidate, { capture: true, passive: true });
	window.addEventListener("resize", invalidate);
	update();

	// Without moveBefore, a reordered row is removed and re-inserted, which closes the popover and
	// blurs whatever it held. Only cleanup may close it, so reopen it and hand focus back.
	const keepOpen = () => {
		if (!panel.isConnected) return;
		const active = document.activeElement;
		if (panel.matches(":popover-open")) {
			held = active instanceof HTMLElement && panel.contains(active) ? active : undefined;
			return;
		}
		panel.showPopover();
		stale = true;
		if (held?.isConnected && (active === null || active === document.body)) held.focus({ preventScroll: true });
	};

	// No observer reports an element moving, so an open panel checks its trigger's rect every frame.
	const tick = () => {
		frame = requestAnimationFrame(tick);
		keepOpen();
		if (stale || moved()) update();
	};
	let frame = requestAnimationFrame(tick);

	return () => {
		observer?.disconnect();
		window.removeEventListener("scroll", invalidate, true);
		window.removeEventListener("resize", invalidate);
		cancelAnimationFrame(frame);
		if (panel.isConnected && panel.matches(":popover-open")) panel.hidePopover();
	};
}
