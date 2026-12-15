import { afterEach, describe, expect, test } from "bun:test";
import { createRoot, createSignal } from "solid-js";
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
		expect(shown).toEqual([panel]);
		setOpen(false);
		setOpen(true);
		expect(shown).toEqual([panel, panel]);
		dispose();
	});

	test("onShown does not fire while closed, and a missing trigger skips it", () => {
		const [open, setOpen] = createSignal(false);
		const [withTrigger, setWithTrigger] = createSignal(true);
		const panel = document.createElement("div");
		document.body.append(panel);
		MOUNTED_NODES.push(panel);
		const shown: HTMLElement[] = [];

		const dispose = mount(() => {
			useAnchoredPanel({
				open,
				trigger: () => (withTrigger() ? document.createElement("button") : undefined),
				panel: () => panel,
				side: () => "bottom",
				align: () => "start",
				onShown: (el) => shown.push(el),
			});
		});

		setOpen(true);
		expect(shown).toEqual([panel]);

		setWithTrigger(false);
		setOpen(false);
		setOpen(true);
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
