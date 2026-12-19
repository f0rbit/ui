import { afterEach, describe, expect, test } from "bun:test";
import { createRoot, flush } from "solid-js";
import { type HoverPanel, type HoverPanelOptions, useHoverPanel } from "./hover-panel";

const NODES: HTMLElement[] = [];

afterEach(() => {
	for (const node of NODES.splice(0)) node.remove();
});

const base: HoverPanelOptions = {
	idPrefix: "t",
	trigger: () => undefined,
	side: () => "top",
	align: () => "center",
	openDelay: () => 0,
	closeDelay: () => 0,
	hoverable: false,
	touch: "emulated-hover",
	pointerFocusOpens: true,
};

/** The core on a bare wrapper element: refs are set before the flush that attaches its listeners. */
const mount = (overrides: Partial<HoverPanelOptions> = {}) => {
	const wrapper = document.createElement("span");
	const panel = document.createElement("span");
	wrapper.append(panel);
	document.body.append(wrapper);
	NODES.push(wrapper);
	const { hover, dispose } = createRoot((root_dispose) => {
		const created: HoverPanel = useHoverPanel({ ...base, ...overrides });
		created.wrapperRef(wrapper);
		created.panelRef(panel);
		return { hover: created, dispose: root_dispose };
	});
	flush();
	return { hover, wrapper, dispose };
};

describe("useHoverPanel", () => {
	test("zero delays open and close synchronously (Tooltip's 1.0 behaviour)", () => {
		const { hover, dispose } = mount();
		hover.on.enter(new MouseEvent("mouseenter"));
		flush();
		expect(hover.open()).toBe(true);
		expect(hover.openedBy()).toBe("hover");

		hover.on.leave(new MouseEvent("mouseleave"));
		flush();
		expect(hover.open()).toBe(false);
		dispose();
	});

	test("a close delay is cancelled by re-entering, and ignored when the panel isn't hoverable", () => {
		const queued: Array<() => void> = [];
		const schedule = (fn: () => void) => {
			queued.push(fn);
			return () => {
				queued.splice(queued.indexOf(fn), 1);
			};
		};
		const hoverable = mount({ openDelay: () => 0, closeDelay: () => 300, hoverable: true, schedule });
		hoverable.hover.on.enter(new MouseEvent("mouseenter"));
		hoverable.hover.on.leave(new MouseEvent("mouseleave"));
		expect(queued).toHaveLength(1);
		hoverable.hover.on.enter(new MouseEvent("mouseenter"));
		expect(queued).toHaveLength(0);
		hoverable.dispose();

		const plain = mount({ closeDelay: () => 300, hoverable: false, schedule });
		plain.hover.on.enter(new MouseEvent("mouseenter"));
		plain.hover.on.leave(new MouseEvent("mouseleave"));
		flush();
		expect(plain.hover.open()).toBe(false);
		expect(queued).toHaveLength(0);
		plain.dispose();
	});

	test("Escape closes an open panel and stops there; closed, it passes through", () => {
		const { hover, wrapper, dispose } = mount();
		const seen: string[] = [];
		const record = (event: KeyboardEvent) => seen.push(event.key);
		document.addEventListener("keydown", record);
		const escape = () => wrapper.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

		escape();
		expect(seen).toEqual(["Escape"]);

		hover.on.focusIn();
		flush();
		escape();
		flush();
		expect(seen).toEqual(["Escape"]);
		expect(hover.open()).toBe(false);
		document.removeEventListener("keydown", record);
		dispose();
	});
});
