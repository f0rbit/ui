import { afterEach, describe, expect, test } from "bun:test";
import { createRoot, createSignal, flush } from "solid-js";
import { useAnchoredPanel, useDocumentListener, useElementListener } from "./overlay";

const MOUNTED_NODES: HTMLElement[] = [];

afterEach(() => {
	for (const node of MOUNTED_NODES.splice(0)) node.remove();
});

const mount = (body: () => void): (() => void) => {
	let dispose: (() => void) | undefined;
	createRoot((root_dispose) => {
		body();
		dispose = root_dispose;
	});
	// onSettled and effect computes run on the scheduled flush, not at creation: drain it so the
	// setup the test dispatches against is attached before the first assertion.
	flush();
	return dispose as () => void;
};

describe("useAnchoredPanel", () => {
	test("onShown fires when the panel opens, and again on reopen", () => {
		const [open, setOpen] = createSignal(false);
		const trigger = document.createElement("button");
		const panel = document.createElement("div");
		document.body.append(trigger, panel);
		MOUNTED_NODES.push(trigger, panel);
		const shown: HTMLElement[] = [];

		const dispose = mount(() => {
			useAnchoredPanel({
				open,
				trigger: () => trigger,
				panel: () => panel,
				side: () => "bottom",
				align: () => "start",
				onShown: (el) => shown.push(el),
			});
		});

		setOpen(true);
		flush();
		expect(shown).toEqual([panel]);
		// 2.0 batches writes per frame: close and reopen must land in separate flushes, or the
		// batched writes net to the already-committed value and the effect never re-runs.
		setOpen(false);
		flush();
		setOpen(true);
		flush();
		expect(shown).toEqual([panel, panel]);
		dispose();
	});

	test("onShown does not fire while closed, and a missing trigger skips it", () => {
		const [open, setOpen] = createSignal(false);
		// Refs are plain variables in the components (read in the apply, after the DOM commit), so
		// the trigger here is too: a signal read in the apply would be an untracked read.
		const refs: { trigger: HTMLElement | undefined } = { trigger: undefined };
		const panel = document.createElement("div");
		document.body.append(panel);
		MOUNTED_NODES.push(panel);
		const shown: HTMLElement[] = [];

		const dispose = mount(() => {
			useAnchoredPanel({
				open,
				trigger: () => refs.trigger,
				panel: () => panel,
				side: () => "bottom",
				align: () => "start",
				onShown: (el) => shown.push(el),
			});
		});

		setOpen(true);
		flush();
		expect(shown).toEqual([]);

		setOpen(false);
		flush();
		refs.trigger = document.createElement("button");
		setOpen(true);
		flush();
		expect(shown).toEqual([panel]);
		dispose();
	});
});

describe("useDocumentListener", () => {
	test("adds a document listener and removes it on dispose", () => {
		const keys: string[] = [];
		const dispose = mount(() => {
			useDocumentListener("keydown", (event) => keys.push(event.key));
		});

		document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
		expect(keys).toEqual(["Escape"]);

		dispose();
		document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
		expect(keys).toEqual(["Escape"]);
	});
});

describe("useElementListener", () => {
	test("listens on the wrapper element and stops on dispose", () => {
		const wrapper = document.createElement("div");
		document.body.append(wrapper);
		MOUNTED_NODES.push(wrapper);
		const keys: string[] = [];

		const dispose = mount(() => {
			useElementListener(
				() => wrapper,
				"keydown",
				(event) => keys.push(event.key),
			);
		});

		wrapper.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
		expect(keys).toEqual(["Escape"]);

		dispose();
		wrapper.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
		expect(keys).toEqual(["Escape"]);
	});

	test("a missing target at mount is a no-op, not a crash", () => {
		const keys: string[] = [];
		const dispose = mount(() => {
			useElementListener(
				() => undefined,
				"keydown",
				(event) => keys.push(event.key),
			);
		});

		document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
		expect(keys).toEqual([]);
		dispose();
	});
});

describe("useAnchoredPanel keepSide", () => {
	test("threads keepSide: later placements keep the first resolved side", async () => {
		const restoreHeight = window.innerHeight;
		window.innerHeight = 760;
		const [open, setOpen] = createSignal(false);
		const triggerEl = document.createElement("button");
		triggerEl.getBoundingClientRect = () => new DOMRect(0, 410, 200, 10);
		const panelEl = document.createElement("div");
		const heights = [280, 400];
		panelEl.getBoundingClientRect = () => new DOMRect(0, 0, 224, heights.shift() ?? 400);
		document.body.append(triggerEl, panelEl);
		MOUNTED_NODES.push(triggerEl);
		const popover = (panelEl as unknown as Record<string, unknown>).showPopover;
		// happy-dom 21 has no Popover API; patch the panel so anchorPanel takes the top-layer path.
		(panelEl as unknown as Record<string, unknown>).showPopover = () => {};

		const dispose = mount(() => {
			useAnchoredPanel({
				open,
				trigger: () => triggerEl,
				panel: () => panelEl,
				side: () => "bottom",
				align: () => "start",
				keepSide: () => true,
			});
		});

		setOpen(true);
		flush();
		expect(panelEl.dataset.side).toBe("bottom");

		window.dispatchEvent(new Event("scroll"));
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(panelEl.dataset.side).toBe("bottom");

		// Inline cleanup, ordered: anchorPanel's teardown calls matches(":popover-open"), which
		// happy-dom cannot parse — the isConnected guard must short-circuit before it. The test
		// sits last in its file, so a failure skips only its own cleanup.
		panelEl.remove();
		dispose();
		if (popover === undefined) delete (panelEl as unknown as Record<string, unknown>).showPopover;
		window.innerHeight = restoreHeight;
	});
});
