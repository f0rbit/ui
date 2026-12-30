import { afterEach, describe, expect, test } from "bun:test";
import { anchorPanel, place, remToPx, type AnchorTarget } from "./anchor";
import type { AnchorRect, AnchorSize } from "./anchor";

const trigger = (over: Partial<AnchorRect> = {}): AnchorRect => ({
	top: 0,
	bottom: 100,
	left: 0,
	right: 50,
	width: 50,
	height: 100,
	...over,
});

const panel = (over: Partial<AnchorSize> = {}): AnchorSize => ({ width: 200, height: 80, ...over });

/** happy-dom 21 has no Popover API; patch a panel so anchorPanel takes the top-layer path. */
const withPopoverApi = (panel_element: HTMLElement): (() => void) => {
	const record = panel_element as unknown as Record<string, unknown>;
	const original = record.showPopover;
	record.showPopover = () => {};
	return () => {
		if (original === undefined) delete record.showPopover;
		else record.showPopover = original;
	};
};

describe("place", () => {
	test("fits below: opens under the trigger at the full remaining space", () => {
		const result = place({
			trigger: trigger({ bottom: 100 }),
			panel: panel({ height: 80 }),
			viewport: { width: 800, height: 600 },
			side: "bottom",
			align: "start",
			gap: 4,
			avoidCollisions: true,
		});
		expect(result).toEqual({ top: 104, left: 4, side: "bottom", availableHeight: 492 });
	});

	test("flips to top when there is no room below and room above", () => {
		const result = place({
			trigger: trigger({ top: 200, bottom: 250, height: 50 }),
			panel: panel({ height: 80 }),
			viewport: { width: 800, height: 300 },
			side: "bottom",
			align: "start",
			gap: 4,
			avoidCollisions: true,
		});
		expect(result.side).toBe("top");
		expect(result.availableHeight).toBe(192);
		expect(result.top).toBe(200 - 4 - 80);
	});

	test("neither side fits: the preferred side is kept and availableHeight is the space minus the gap", () => {
		const result = place({
			trigger: trigger({ top: 140, bottom: 160, height: 20 }),
			panel: panel({ height: 200 }),
			viewport: { width: 800, height: 300 },
			side: "bottom",
			align: "start",
			gap: 4,
			avoidCollisions: true,
		});
		expect(result.side).toBe("bottom");
		expect(result.availableHeight).toBe(132 - 4);
		expect(result.top).toBe(164);
	});

	test("prefers top and flips to bottom when the trigger sits at the top edge", () => {
		const result = place({
			trigger: trigger({ top: 10, bottom: 60, height: 50 }),
			panel: panel({ height: 80 }),
			viewport: { width: 800, height: 600 },
			side: "top",
			align: "start",
			gap: 4,
			avoidCollisions: true,
		});
		expect(result.side).toBe("bottom");
		expect(result.top).toBe(64);
		expect(result.availableHeight).toBe(600 - 60 - 8);
	});

	test("align end anchors the panel's right edge at the trigger's right edge", () => {
		const result = place({
			trigger: trigger({ left: 40, right: 100, width: 60 }),
			panel: panel({ width: 60 }),
			viewport: { width: 800, height: 600 },
			side: "bottom",
			align: "end",
			gap: 4,
			avoidCollisions: true,
		});
		expect(result.left).toBe(100 - 60);
	});

	test("the left clamp holds the panel inside both viewport edges", () => {
		const offLeft = place({
			trigger: trigger({ left: -20, right: 30 }),
			panel: panel({ width: 60 }),
			viewport: { width: 800, height: 600 },
			side: "bottom",
			align: "start",
			gap: 4,
			avoidCollisions: true,
		});
		expect(offLeft.left).toBe(4);

		const offRight = place({
			trigger: trigger({ left: 830, right: 880 }),
			panel: panel({ width: 60 }),
			viewport: { width: 800, height: 600 },
			side: "bottom",
			align: "end",
			gap: 4,
			avoidCollisions: true,
		});
		expect(offRight.left).toBe(800 - 60 - 4);

		const widerThanViewport = place({
			trigger: trigger(),
			panel: panel({ width: 900 }),
			viewport: { width: 800, height: 600 },
			side: "bottom",
			align: "start",
			gap: 4,
			avoidCollisions: true,
		});
		expect(widerThanViewport.left).toBe(4);
	});

	test("avoidCollisions false keeps the exact preferred placement: no flip and no clamp", () => {
		const result = place({
			trigger: trigger({ top: 10, bottom: 60, left: 100, right: 150, height: 50 }),
			panel: panel({ width: 60, height: 80 }),
			viewport: { width: 800, height: 600 },
			side: "top",
			align: "start",
			gap: 4,
			avoidCollisions: false,
		});
		expect(result.side).toBe("top");
		expect(result.left).toBe(100);
		expect(result.availableHeight).toBe(0);
		expect(result.top).toBe(6);
	});

	test("align center centres the panel on the trigger when it fits", () => {
		const result = place({
			trigger: trigger({ left: 100, right: 150, width: 50 }),
			panel: panel({ width: 60 }),
			viewport: { width: 800, height: 600 },
			side: "top",
			align: "center",
			gap: 4,
			avoidCollisions: true,
		});
		expect(result.left).toBe(100 + (50 - 60) / 2);
	});

	test("tooltip prefers top and flips to bottom when the trigger sits at the viewport top (center align)", () => {
		const result = place({
			trigger: trigger({ top: 10, bottom: 60, height: 50, left: 100, right: 150, width: 50 }),
			panel: panel({ width: 60, height: 80 }),
			viewport: { width: 800, height: 600 },
			side: "top",
			align: "center",
			gap: 4,
			avoidCollisions: true,
		});
		expect(result.side).toBe("bottom");
		expect(result.top).toBe(64);
		expect(result.left).toBe(95);
	});

	test("tooltip stays bottom when both the trigger and the flipped space are tight", () => {
		const result = place({
			trigger: trigger({ top: 10, bottom: 60, height: 50 }),
			panel: panel({ height: 80 }),
			viewport: { width: 800, height: 100 },
			side: "top",
			align: "center",
			gap: 4,
			avoidCollisions: true,
		});
		expect(result.side).toBe("top");
	});

	test("tooltip near the left edge is clamped so its left edge moves right (center align)", () => {
		const result = place({
			trigger: trigger({ left: 10, right: 60, width: 50 }),
			panel: panel({ width: 200 }),
			viewport: { width: 800, height: 600 },
			side: "top",
			align: "center",
			gap: 4,
			avoidCollisions: true,
		});
		expect(result.left).toBe(4);
	});

	test("tooltip near the right edge is clamped so its right edge stays inside (center align)", () => {
		const result = place({
			trigger: trigger({ left: 750, right: 790, width: 40 }),
			panel: panel({ width: 200 }),
			viewport: { width: 800, height: 600 },
			side: "top",
			align: "center",
			gap: 4,
			avoidCollisions: true,
		});
		expect(result.left).toBe(800 - 200 - 4);
	});

	test("a center-aligned panel wider than the viewport clamps to the left gap", () => {
		const result = place({
			trigger: trigger(),
			panel: panel({ width: 900 }),
			viewport: { width: 800, height: 600 },
			side: "bottom",
			align: "center",
			gap: 4,
			avoidCollisions: true,
		});
		expect(result.left).toBe(4);
	});

	test("a zero-size viewport never throws", () => {
		const result = place({
			trigger: trigger(),
			panel: panel(),
			viewport: { width: 0, height: 0 },
			side: "bottom",
			align: "start",
			gap: 4,
			avoidCollisions: true,
		});
		expect(Number.isFinite(result.top)).toBe(true);
		expect(Number.isFinite(result.left)).toBe(true);
		expect(result.availableHeight).toBe(0);
	});

	test("negative space is clamped to zero on both sides", () => {
		const result = place({
			trigger: trigger({ top: -50, bottom: -30, height: 20 }),
			panel: panel({ height: 200 }),
			viewport: { width: 800, height: 100 },
			side: "top",
			align: "start",
			gap: 4,
			avoidCollisions: true,
		});
		expect(result.side).toBe("top");
		expect(result.availableHeight).toBe(0);
	});
});

describe("remToPx", () => {
	test("converts rem values with the root font size", () => {
		expect(remToPx("0.25rem", 16)).toBe(4);
		expect(remToPx("1.5rem", 10)).toBe(15);
	});

	test("returns 0 for non-rem values and junk", () => {
		expect(remToPx("4px", 16)).toBe(0);
		expect(remToPx("bogus", 16)).toBe(0);
	});
});

describe("anchorPanel", () => {
	test("accepts a virtual (non-element) anchor target", () => {
		const virtual: AnchorTarget = { getBoundingClientRect: () => new DOMRect(20, 10, 100, 40) };
		// Without the Popover API (happy-dom) the helper declines and the CSS fallback stays in place.
		expect(
			anchorPanel(virtual, document.createElement("div"), { side: "bottom", align: "start", avoidCollisions: true }),
		).toBeUndefined();
	});
});

describe("place with flip", () => {
	const FLIP_INPUT = {
		trigger: trigger({ top: 410, bottom: 420, height: 10 }),
		panel: panel({ width: 60, height: 200 }),
		viewport: { width: 800, height: 600 },
		side: "bottom",
		align: "start",
		gap: 4,
	} as const;

	test("flip false keeps the requested side when it doesn't fit, capped by the space left", () => {
		const result = place({ ...FLIP_INPUT, avoidCollisions: true, flip: false });
		expect(result.side).toBe("bottom");
		expect(result.availableHeight).toBe(600 - 420 - 8 - 4);
		expect(result.top).toBe(424);
	});

	test("flip defaults to avoidCollisions: it still flips when omitted", () => {
		const result = place({ ...FLIP_INPUT, avoidCollisions: true });
		expect(result.side).toBe("top");
	});

	test("flip false still clamps horizontally", () => {
		const result = place({
			trigger: trigger({ left: 780, right: 830, width: 50 }),
			panel: panel({ width: 60, height: 80 }),
			viewport: { width: 800, height: 600 },
			side: "bottom",
			align: "start",
			gap: 4,
			avoidCollisions: true,
			flip: false,
		});
		expect(result.left).toBe(800 - 60 - 4);
	});
});

/** Frames that run only when stepped. */
const fakeFrames = () => {
	const real = { request: globalThis.requestAnimationFrame, cancel: globalThis.cancelAnimationFrame };
	const queue = new Map<number, FrameRequestCallback>();
	let next_id = 0;
	globalThis.requestAnimationFrame = (callback) => {
		next_id += 1;
		queue.set(next_id, callback);
		return next_id;
	};
	globalThis.cancelAnimationFrame = (id) => {
		queue.delete(id);
	};
	return {
		pending: () => queue.size,
		step: () => {
			const due = [...queue.values()];
			queue.clear();
			for (const callback of due) callback(0);
		},
		restore: () => {
			globalThis.requestAnimationFrame = real.request;
			globalThis.cancelAnimationFrame = real.cancel;
		},
	};
};

describe("anchorPanel follows its trigger", () => {
	const teardowns: (() => void)[] = [];

	afterEach(() => {
		for (const teardown of teardowns.splice(0)) teardown();
	});

	const open = (target?: AnchorTarget) => {
		const frames = fakeFrames();
		const at = { x: 100, y: 100, width: 50 };
		const reads = { panel: 0 };
		const button = document.createElement("button");
		button.getBoundingClientRect = () =>
			button.isConnected ? new DOMRect(at.x, at.y, at.width, 20) : new DOMRect(0, 0, 0, 0);
		const panelEl = document.createElement("div");
		panelEl.getBoundingClientRect = () => {
			reads.panel += 1;
			return new DOMRect(0, 0, 80, 40);
		};
		document.body.append(button, panelEl);
		// happy-dom can't parse :popover-open, and has no top layer.
		const topLayer = { open: true, shows: 0 };
		const matches = panelEl.matches.bind(panelEl);
		panelEl.matches = (selector: string) => (selector === ":popover-open" ? topLayer.open : matches(selector));
		withPopoverApi(panelEl);
		panelEl.showPopover = () => {
			topLayer.open = true;
			topLayer.shows += 1;
		};
		panelEl.hidePopover = () => {
			topLayer.open = false;
		};
		const stop = anchorPanel(target ?? button, panelEl, { side: "bottom", align: "start", avoidCollisions: true });
		// The panel is detached first: teardown's matches(":popover-open") is unparseable in happy-dom.
		const close = () => {
			panelEl.remove();
			stop?.();
		};
		teardowns.push(() => {
			close();
			button.remove();
			frames.restore();
		});
		return { frames, at, reads, topLayer, button, panel: panelEl, close };
	};

	test("re-places the panel on the next frame after the trigger moves or resizes", () => {
		const rig = open();
		expect([rig.panel.style.top, rig.panel.style.left]).toEqual(["124px", "100px"]);

		rig.at.y = 300;
		rig.at.x = 140;
		rig.frames.step();
		expect([rig.panel.style.top, rig.panel.style.left]).toEqual(["324px", "140px"]);

		rig.at.width = 90;
		rig.frames.step();
		expect(rig.panel.style.getPropertyValue("--anchor-width")).toBe("90px");
	});

	test("an unchanged rect writes no styles and measures nothing", () => {
		const rig = open();
		rig.panel.style.top = "1px";
		const measured = rig.reads.panel;

		rig.frames.step();
		rig.frames.step();
		expect(rig.panel.style.top).toBe("1px");
		expect(rig.reads.panel).toBe(measured);
		expect(rig.frames.pending()).toBe(1);
	});

	test("a move and a scroll in one frame place once", () => {
		const rig = open();
		const measured = rig.reads.panel;

		rig.at.y = 200;
		window.dispatchEvent(new Event("scroll"));
		rig.frames.step();
		rig.frames.step();
		expect(rig.reads.panel).toBe(measured + 1);
	});

	test("cleanup stops the frames", () => {
		const rig = open();
		rig.frames.step();
		rig.close();
		expect(rig.frames.pending()).toBe(0);
	});

	test("a disconnected trigger leaves the panel where it was", () => {
		const rig = open();
		rig.button.remove();
		rig.frames.step();
		window.dispatchEvent(new Event("scroll"));
		rig.frames.step();
		expect([rig.panel.style.top, rig.panel.style.left]).toEqual(["124px", "100px"]);
		expect(rig.panel.dataset.anchorHidden).toBeUndefined();
	});

	test("reopens a panel the browser closed while it was still open, and places it again", () => {
		const rig = open();
		rig.frames.step();
		rig.topLayer.open = false;
		rig.at.y = 300;
		rig.frames.step();
		expect(rig.topLayer).toEqual({ open: true, shows: 2 });
		expect(rig.panel.style.top).toBe("324px");

		rig.frames.step();
		expect(rig.topLayer.shows).toBe(2);
	});

	test("gives focus back to the reopened panel only if it fell to the page", () => {
		const rig = open();
		const item = document.createElement("button");
		rig.panel.append(item);
		item.focus();
		rig.frames.step();

		rig.topLayer.open = false;
		item.blur();
		rig.frames.step();
		expect(document.activeElement === item).toBe(true);

		rig.topLayer.open = false;
		rig.button.focus();
		rig.frames.step();
		expect(document.activeElement === rig.button).toBe(true);
	});

	test("does not take focus back after it left an open panel", () => {
		const rig = open();
		const item = document.createElement("button");
		rig.panel.append(item);
		item.focus();
		rig.frames.step();
		item.blur();
		rig.frames.step();

		rig.topLayer.open = false;
		rig.frames.step();
		expect(document.activeElement === document.body).toBe(true);
	});

	test("cleanup leaves a closed panel closed", () => {
		const rig = open();
		rig.close();
		rig.topLayer.open = false;
		rig.frames.step();
		expect(rig.topLayer).toEqual({ open: false, shows: 1 });
	});

	test("a trigger with no box keeps the last position until it returns", () => {
		const rig = open();
		rig.button.getClientRects = () => [] as unknown as DOMRectList;
		rig.at.y = 0;
		rig.at.x = 0;
		rig.at.width = 0;
		rig.frames.step();
		window.dispatchEvent(new Event("scroll"));
		rig.frames.step();
		expect([rig.panel.style.top, rig.panel.style.left]).toEqual(["124px", "100px"]);
		expect(rig.panel.style.getPropertyValue("--anchor-width")).toBe("50px");

		rig.button.getClientRects = () => [new DOMRect()] as unknown as DOMRectList;
		rig.at.y = 300;
		rig.at.x = 100;
		rig.at.width = 50;
		rig.frames.step();
		expect(rig.panel.style.top).toBe("324px");
	});

	test("follows a virtual target, hiding the panel once it leaves the viewport", () => {
		const point = { y: 50 };
		const rig = open({ getBoundingClientRect: () => new DOMRect(20, point.y, 0, 0) });
		expect(rig.panel.style.top).toBe("54px");

		point.y = 90;
		rig.frames.step();
		expect(rig.panel.style.top).toBe("94px");

		point.y = -100;
		rig.frames.step();
		expect(rig.panel.dataset.anchorHidden).toBe("");
	});
});

describe("anchorPanel keepSide", () => {
	test("keeps the first resolved side and stops flipping on later updates", async () => {
		const restoreHeight = window.innerHeight;
		window.innerHeight = 760;
		const triggerEl = document.createElement("button");
		triggerEl.getBoundingClientRect = () => new DOMRect(0, 410, 200, 10);
		const panelEl = document.createElement("div");
		const heights = [280, 400];
		panelEl.getBoundingClientRect = () => new DOMRect(0, 0, 224, heights.shift() ?? 400);
		document.body.append(triggerEl, panelEl);
		const restorePopover = withPopoverApi(panelEl);

		// Inline cleanup, ordered: anchorPanel's teardown calls matches(":popover-open"), which
		// happy-dom cannot parse — the isConnected guard must short-circuit before it. The test
		// sits last in its file, so a failure skips only its own cleanup.
		const stop = anchorPanel(triggerEl, panelEl, {
			side: "bottom",
			align: "start",
			avoidCollisions: true,
			keepSide: true,
		});
		expect(panelEl.dataset.side).toBe("bottom");

		// The 6-row month no longer fits below and would flip without keepSide.
		window.dispatchEvent(new Event("scroll"));
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(panelEl.dataset.side).toBe("bottom");

		panelEl.remove();
		triggerEl.remove();
		stop?.();
		restorePopover();
		window.innerHeight = restoreHeight;
	});
});
