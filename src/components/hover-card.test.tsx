import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, flush, render } from "../../test/solid";
import { HoverCard } from "./hover-card";

afterEach(cleanup);

/** Manual timers: nothing fires until `runAll`, and a cancelled task never runs. */
const manualQueue = () => {
	const tasks: Array<{ fn: () => void; live: boolean }> = [];
	return {
		schedule: (fn: () => void) => {
			const task = { fn, live: true };
			tasks.push(task);
			return () => {
				task.live = false;
			};
		},
		pending: () => tasks.filter((task) => task.live).length,
		runAll: () => {
			for (const task of tasks.splice(0).filter((entry) => entry.live)) task.fn();
			flush();
		},
	};
};

const pointer = (target: Element, type: string, init: PointerEventInit = {}) => {
	target.dispatchEvent(
		new PointerEvent(type, {
			bubbles: type !== "pointerenter" && type !== "pointerleave",
			pointerType: "mouse",
			...init,
		}),
	);
	flush();
};

const click = (target: Element, init: MouseEventInit = {}) => {
	const event = new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, ...init });
	target.dispatchEvent(event);
	flush();
	return event;
};

const keydown = (target: Element, key: string) => {
	const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
	target.dispatchEvent(event);
	flush();
	return event;
};

const isOpen = (panel: HTMLElement) => panel.getAttribute("hidden") === null;

const mention = (queue = manualQueue(), name = "priya") => {
	const screen = render(() => (
		<HoverCard content={`${name} · Platform lead`} schedule={queue.schedule}>
			<a href={`#${name}`}>{`@${name}`}</a>
		</HoverCard>
	));
	const panel = screen.getByRole("tooltip", { hidden: true });
	const wrapper = panel.parentElement ?? panel;
	return { screen, queue, panel, wrapper, link: screen.getByRole("link", { name: `@${name}` }) };
};

const touchTap = (link: Element, at = { x: 5, y: 5 }) => {
	pointer(link, "pointerdown", { pointerType: "touch", clientX: at.x, clientY: at.y });
	return click(link, { clientX: at.x, clientY: at.y });
};

const documentClicks: Array<() => void> = [];
const listenForDocumentClicks = () => {
	const seen: Event[] = [];
	const record = (event: Event) => seen.push(event);
	document.addEventListener("click", record);
	documentClicks.push(() => {
		document.removeEventListener("click", record);
	});
	return seen;
};

afterEach(() => {
	for (const stop of documentClicks.splice(0)) stop();
});

describe("HoverCard: mouse and focus", () => {
	test("leaving before openDelay cancels the open", () => {
		const { queue, panel, wrapper } = mention();
		pointer(wrapper, "pointerenter");
		expect(queue.pending()).toBe(1);
		expect(isOpen(panel)).toBe(false);

		pointer(wrapper, "pointerleave");
		expect(queue.pending()).toBe(0);
		queue.runAll();
		expect(isOpen(panel)).toBe(false);
	});

	test("re-entering cancels the close, and leaving closes after closeDelay", () => {
		const { queue, panel, wrapper } = mention();
		pointer(wrapper, "pointerenter");
		queue.runAll();
		expect(isOpen(panel)).toBe(true);
		expect(wrapper.getAttribute("data-opened-by")).toBe("hover");

		pointer(wrapper, "pointerleave");
		pointer(wrapper, "pointerenter");
		queue.runAll();
		expect(isOpen(panel)).toBe(true);

		pointer(wrapper, "pointerleave");
		queue.runAll();
		expect(isOpen(panel)).toBe(false);
	});

	test("a touch-type pointerenter (the tap's emulated hover) does nothing", () => {
		const { queue, panel, wrapper } = mention();
		pointer(wrapper, "pointerenter", { pointerType: "touch" });
		expect(queue.pending()).toBe(0);
		expect(isOpen(panel)).toBe(false);
	});

	test("focus after a pointer press doesn't open; focus after a keydown opens synchronously", () => {
		const { panel, wrapper, link } = mention();
		pointer(link, "pointerdown");
		fireEvent.focusIn(wrapper);
		expect(isOpen(panel)).toBe(false);

		keydown(link, "Tab");
		fireEvent.focusIn(wrapper);
		expect(isOpen(panel)).toBe(true);
		expect(wrapper.getAttribute("data-opened-by")).toBe("focus");

		fireEvent.focusOut(wrapper);
		expect(isOpen(panel)).toBe(false);
	});

	test("the trigger is described by the panel, which is a role=tooltip", () => {
		const { panel, link } = mention();
		expect(panel.getAttribute("role")).toBe("tooltip");
		expect(link.getAttribute("aria-describedby")).toBe(panel.id);
		expect(link.getAttribute("aria-expanded")).toBeNull();
		expect(link.getAttribute("aria-haspopup")).toBeNull();
	});

	test("Escape stops propagation only when the card was open (a Modal around it keeps its Escape otherwise)", () => {
		const { panel, wrapper, link } = mention();
		const seen: string[] = [];
		const record = (event: KeyboardEvent) => seen.push(event.key);
		document.addEventListener("keydown", record);

		keydown(link, "Escape");
		expect(seen).toEqual(["Escape"]);

		fireEvent.focusIn(wrapper);
		expect(isOpen(panel)).toBe(true);
		keydown(link, "Escape");
		expect(seen).toEqual(["Escape"]);
		expect(isOpen(panel)).toBe(false);
		document.removeEventListener("keydown", record);
	});
});

describe("HoverCard: tap twice", () => {
	test("the first tap is swallowed and opens the card at once", () => {
		const { panel, wrapper, link } = mention();
		const seen = listenForDocumentClicks();
		const first = touchTap(link);
		expect(first.defaultPrevented).toBe(true);
		expect(seen).toHaveLength(0);
		expect(isOpen(panel)).toBe(true);
		expect(wrapper.getAttribute("data-opened-by")).toBe("tap");
	});

	test("the second tap follows through and closes the card", () => {
		const { panel, link } = mention();
		const seen = listenForDocumentClicks();
		touchTap(link);
		const second = touchTap(link);
		expect(second.defaultPrevented).toBe(false);
		expect(seen).toHaveLength(1);
		expect(isOpen(panel)).toBe(false);
	});

	test("Enter (a keydown, then a click with detail 0) is never intercepted", () => {
		const { link } = mention();
		keydown(link, "Enter");
		expect(click(link, { detail: 0 }).defaultPrevented).toBe(false);
	});

	test("a mouse press then a click is never intercepted", () => {
		const { panel, link } = mention();
		pointer(link, "pointerdown", { pointerType: "mouse", clientX: 5, clientY: 5 });
		expect(click(link, { clientX: 5, clientY: 5 }).defaultPrevented).toBe(false);
		expect(isOpen(panel)).toBe(false);
	});

	test("a touch press followed by a click more than 10px away is not a tap on the trigger", () => {
		const { panel, link } = mention();
		pointer(link, "pointerdown", { pointerType: "touch", clientX: 5, clientY: 5 });
		expect(click(link, { clientX: 30, clientY: 5 }).defaultPrevented).toBe(false);
		expect(isOpen(panel)).toBe(false);
	});

	test("a detail-0 click after a touch press (assistive tech) follows the link", () => {
		const { panel, link } = mention();
		pointer(link, "pointerdown", { pointerType: "touch", clientX: 5, clientY: 5 });
		expect(click(link, { detail: 0, clientX: 5, clientY: 5 }).defaultPrevented).toBe(false);
		expect(isOpen(panel)).toBe(false);
	});

	test("while tap-opened, blur keeps the card, and an outside press closes it", () => {
		const { panel, wrapper, link } = mention();
		touchTap(link);
		fireEvent.focusOut(wrapper);
		expect(isOpen(panel)).toBe(true);

		pointer(panel, "pointerdown", { pointerType: "touch" });
		expect(isOpen(panel)).toBe(true);

		pointer(document.body, "pointerdown", { pointerType: "touch" });
		expect(isOpen(panel)).toBe(false);
	});

	test("a press on another card's trigger closes the first, and that card's tap opens its own", () => {
		const a = mention(manualQueue(), "priya");
		const b = mention(manualQueue(), "jonas");
		touchTap(a.link);
		expect(isOpen(a.panel)).toBe(true);

		const second = touchTap(b.link);
		expect(second.defaultPrevented).toBe(true);
		expect(isOpen(a.panel)).toBe(false);
		expect(isOpen(b.panel)).toBe(true);
	});
});
