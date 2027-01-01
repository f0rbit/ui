import { afterEach, describe, expect, test } from "bun:test";
import { createSignal, flush } from "solid-js";
import { cleanup, fireEvent, render } from "../../test/solid";
import { LogViewer, type LogLine } from "./log-viewer";

afterEach(cleanup);

const LINES: LogLine[] = [
	{ id: "a", text: "pulse slow", level: "warn", time: "12:04:03" },
	{ id: "b", text: "grants granted" },
];

const MARKUP_1_4_2 = [
	'<div class="log-viewer" data-following="">',
	'<div class="log-viewer-viewport" role="region" tabindex="0" aria-label="run log" style="height: 60px; --log-row-height: 20px;">',
	'<ol class="log-viewer-lines" role="log" style="padding-block: 0px 0px;">',
	'<li class="log-viewer-line" data-log-id="a" aria-setsize="2" aria-posinset="1">',
	'<span class="log-viewer-no">1</span><span class="log-viewer-time">12:04:03</span>',
	'<span class="log-viewer-level log-viewer-level-warn">warn</span><span class="log-viewer-msg">pulse slow</span></li>',
	'<li class="log-viewer-line" data-log-id="b" aria-setsize="2" aria-posinset="2">',
	'<span class="log-viewer-no">2</span><span class="log-viewer-msg">grants granted</span></li>',
	"</ol></div></div>",
].join("");

/** Solid's comment anchors are not markup anyone sees. */
const markupOf = (container: HTMLElement): string => container.innerHTML.replace(/<!--[^>]*-->/g, "");

const many = (count: number, from = 0): LogLine[] =>
	Array.from({ length: count }, (_, i) => ({ id: `l${String(from + i)}`, text: `step ${String(from + i)}` }));

type Setup = {
	lines?: readonly LogLine[];
	selected?: string | null;
	follow?: boolean;
	defaultFollow?: boolean;
};

const idOf = (element: Element | null | undefined): string | undefined =>
	element?.closest<HTMLElement>("li[data-log-id]")?.dataset.logId;

/** height 60 · rowHeight 20: three lines in view. */
const setup = (options: Setup = {}) => {
	const [lines, setLines] = createSignal<readonly LogLine[]>(options.lines ?? many(10));
	const [selected, setSelected] = createSignal<string | null | undefined>(options.selected, { ownedWrite: true });
	const picks: Array<string | null> = [];
	const follows: boolean[] = [];
	const screen = render(() => (
		<LogViewer
			lines={lines()}
			label="run log"
			height={60}
			rowHeight={20}
			follow={options.follow}
			defaultFollow={options.defaultFollow}
			onFollowChange={(following) => follows.push(following)}
			selected={selected()}
			onSelectedChange={(id) => {
				picks.push(id);
				if (options.selected !== undefined) setSelected(id);
			}}
		/>
	));
	const viewport = () => screen.container.querySelector<HTMLDivElement>(".log-viewer-viewport") ?? screen.container;
	const root = () => screen.container.querySelector(".log-viewer") ?? screen.container;
	const buttons = () => [...screen.container.querySelectorAll<HTMLElement>(".log-viewer-select")];
	const button = (id: string): HTMLElement =>
		screen.container.querySelector<HTMLElement>(`li[data-log-id="${id}"] > .log-viewer-select`) ?? screen.container;
	const stops = () =>
		buttons()
			.filter((el) => el.tabIndex === 0)
			.map(idOf);
	const focused = () => idOf(document.activeElement);
	const pressed = () =>
		buttons()
			.filter((el) => el.getAttribute("aria-pressed") === "true")
			.map(idOf);
	const focus = (id: string) => {
		button(id).focus();
		flush();
	};
	const key = (name: string, init: KeyboardEventInit = {}) =>
		fireEvent.keyDown(document.activeElement ?? screen.container, { key: name, ...init });
	const append = (count: number) => {
		setLines((prev) => [...prev, ...many(count, 100)]);
		flush();
	};
	return {
		screen,
		viewport,
		root,
		buttons,
		button,
		stops,
		focused,
		pressed,
		focus,
		key,
		append,
		picks,
		follows,
		setLines,
		setSelected,
	};
};

describe("LogViewer selection", () => {
	test("lines are toggle buttons with one tab stop, on the newest line while following", () => {
		const log = setup();
		expect(log.buttons().every((el) => el.getAttribute("role") === "button")).toBe(true);
		expect(log.stops()).toEqual(["l9"]);
		expect(log.pressed()).toEqual([]);
		expect(log.viewport().tabIndex).toBe(-1);
		expect(log.viewport().getAttribute("role")).toBe("region");
		const item = log.button("l9").closest("li");
		expect([item?.getAttribute("aria-posinset"), item?.getAttribute("aria-setsize")]).toEqual(["10", "10"]);
		expect(log.screen.getByRole("button", { name: /step 9/ }) === log.button("l9")).toBe(true);
	});

	test("unfollowed, the tab stop is the first line in view, or the selected one when in view", () => {
		expect(setup({ defaultFollow: false }).stops()).toEqual(["l0"]);
		cleanup();
		expect(setup({ defaultFollow: false, selected: "l2" }).stops()).toEqual(["l2"]);
		cleanup();
		// l4 is rendered as overscan but out of view: tabbing to it would scroll the log.
		expect(setup({ defaultFollow: false, selected: "l4" }).stops()).toEqual(["l0"]);
	});

	test("click selects, choosing the selected line clears it", () => {
		const log = setup();
		fireEvent.click(log.button("l8"));
		expect(log.pressed()).toEqual(["l8"]);
		fireEvent.click(log.button("l8"));
		expect(log.pressed()).toEqual([]);
		expect(log.picks).toEqual(["l8", null]);
	});

	test("a controlled selection is the parent's", () => {
		const log = setup({ selected: "l8" });
		expect(log.pressed()).toEqual(["l8"]);
		fireEvent.click(log.button("l9"));
		expect(log.pressed()).toEqual(["l9"]);
		log.setSelected(null);
		flush();
		expect(log.pressed()).toEqual([]);
		expect(log.picks).toEqual(["l9"]);
	});

	test("selected alone makes lines selectable without changing by itself", () => {
		const screen = render(() => <LogViewer lines={many(2)} label="run log" height={60} selected={null} />);
		const first = screen.container.querySelector<HTMLElement>(".log-viewer-select") ?? screen.container;
		fireEvent.click(first);
		expect(first.getAttribute("aria-pressed")).toBe("false");
	});

	test("arrows, Home, End and the page keys move focus without selecting", () => {
		const log = setup();
		log.focus("l9");
		log.key("ArrowUp");
		expect(log.focused()).toBe("l8");
		log.key("Home");
		expect(log.focused()).toBe("l0");
		expect(log.viewport().scrollTop).toBe(0);
		log.key("PageDown");
		expect(log.focused()).toBe("l2");
		log.key("ArrowDown");
		expect(log.focused()).toBe("l3");
		expect(log.viewport().scrollTop).toBe(20);
		log.key("PageUp");
		expect(log.focused()).toBe("l1");
		expect(log.stops()).toEqual(["l1"]);
		log.key("End");
		expect(log.focused()).toBe("l9");
		expect(log.viewport().scrollTop).toBe(140);
		expect(log.picks).toEqual([]);
	});

	test("Enter and Space toggle; modified keys are left to the browser", () => {
		const log = setup();
		log.focus("l9");
		log.key("Enter");
		expect(log.pressed()).toEqual(["l9"]);
		log.key(" ");
		expect(log.pressed()).toEqual([]);
		log.key("ArrowUp", { shiftKey: true });
		log.key("Home", { ctrlKey: true });
		log.key("Enter", { metaKey: true });
		expect(log.focused()).toBe("l9");
		expect(log.picks).toEqual(["l9", null]);
	});

	test("moving off the last line releases follow, so appends leave focus alone", () => {
		const log = setup();
		log.focus("l9");
		log.key("ArrowUp");
		expect(log.follows).toEqual([false]);
		expect(log.root().hasAttribute("data-following")).toBe(false);
		const held = log.button("l8");
		log.append(5);
		expect(log.button("l8") === held).toBe(true);
		expect(log.focused()).toBe("l8");
		expect(log.screen.container.querySelector(".log-viewer-pill")?.textContent).toContain("5 new lines");
	});

	test("reaching the last line follows again", () => {
		const log = setup({ defaultFollow: false });
		log.focus("l0");
		log.key("End");
		expect(log.follows).toEqual([true]);
		expect(log.root().hasAttribute("data-following")).toBe(true);
		log.append(1);
		expect(log.viewport().scrollTop).toBe(160);
	});

	test("follow pinned by the parent keeps focus on a line it will not scroll to", () => {
		const log = setup({ follow: true });
		log.focus("l9");
		log.key("Home");
		expect(log.follows).toEqual([false]);
		expect(log.focused()).toBe("l9");
	});

	test("a followed line that scrolls out of the window hands focus to the viewport", () => {
		const log = setup();
		log.focus("l9");
		log.append(20);
		expect(document.activeElement === log.viewport()).toBe(true);
		expect(log.stops()).toEqual(["l119"]);
	});

	test("trimming from the front keeps the focused line's node", () => {
		const log = setup();
		log.focus("l9");
		const held = log.button("l9");
		log.setLines(many(10, 1));
		flush();
		expect(log.button("l9") === held).toBe(true);
		expect(log.focused()).toBe("l9");
	});

	test("a filtered-out selection is kept and marked again when the line returns", () => {
		const log = setup();
		fireEvent.click(log.button("l8"));
		log.setLines(many(3));
		flush();
		expect(log.pressed()).toEqual([]);
		expect(log.picks).toEqual(["l8"]);
		expect(log.stops().length).toBe(1);
		log.setLines([]);
		flush();
		log.setLines(many(10));
		flush();
		expect(log.pressed()).toEqual(["l8"]);
	});

	test("a click that ends a text selection selects nothing", () => {
		const log = setup();
		const text = log.button("l9").querySelector(".log-viewer-msg")?.firstChild;
		const selection = window.getSelection();
		const range = document.createRange();
		range.setStart(text ?? document.body, 0);
		range.setEnd(text ?? document.body, 4);
		selection?.removeAllRanges();
		selection?.addRange(range);
		fireEvent.click(log.button("l9"));
		expect(log.picks).toEqual([]);
		selection?.removeAllRanges();
		fireEvent.click(log.button("l9"));
		expect(log.picks).toEqual(["l9"]);
	});

	test("timestamps, levels, highlight and the gutter render inside the button", () => {
		const screen = render(() => (
			<LogViewer lines={LINES} label="run log" height={60} highlight="slow" selected="a" announce />
		));
		const first = screen.container.querySelector(".log-viewer-select");
		expect(first?.querySelector(".log-viewer-no")?.textContent).toBe("1");
		expect(first?.querySelector(".log-viewer-time")?.textContent).toBe("12:04:03");
		expect(first?.querySelector(".log-viewer-level")?.textContent).toBe("warn");
		expect(first?.querySelector("mark")?.textContent).toBe("slow");
		expect(screen.container.querySelector("ol")?.getAttribute("role")).toBe("log");
	});
});

const pillOf = (container: HTMLElement) => container.querySelector<HTMLButtonElement>(".log-viewer-pill");

describe("LogViewer selection in a live tail", () => {
	test.each(["click", "Enter", " "])("selecting by %p releases follow, so appends keep line and focus", (how) => {
		const log = setup();
		log.focus("l8");
		const held = log.button("l8");
		if (how === "click") fireEvent.click(held);
		else log.key(how);
		expect(log.follows).toEqual([false]);
		expect(log.root().hasAttribute("data-following")).toBe(false);
		log.append(20);
		expect(log.viewport().scrollTop).toBe(140);
		expect(log.button("l8") === held).toBe(true);
		expect(log.focused()).toBe("l8");
		expect(log.pressed()).toEqual(["l8"]);
		expect(pillOf(log.screen.container)?.textContent).toContain("20 new lines");
	});

	test("the tail holds while a line is pressed, so the click lands on it", async () => {
		const log = setup();
		const held = log.button("l8");
		fireEvent.pointerDown(held, { button: 0 });
		log.append(20);
		expect(log.viewport().scrollTop).toBe(140);
		expect(log.button("l8") === held).toBe(true);
		fireEvent.pointerUp(held, { button: 0 });
		fireEvent.click(held);
		await Bun.sleep(5);
		flush();
		expect(log.follows).toEqual([false]);
		expect(log.pressed()).toEqual(["l8"]);
		expect(log.viewport().scrollTop).toBe(140);
	});

	test("a press that selects nothing catches the tail up on release", async () => {
		const log = setup();
		const held = log.button("l8");
		fireEvent.pointerDown(held, { button: 0 });
		log.append(20);
		fireEvent.pointerUp(held, { button: 0 });
		await Bun.sleep(5);
		flush();
		expect(log.follows).toEqual([]);
		expect(log.viewport().scrollTop).toBe(540);
	});

	test("clearing does not resume follow; the pill does", () => {
		const log = setup();
		fireEvent.click(log.button("l8"));
		fireEvent.click(log.button("l8"));
		expect(log.pressed()).toEqual([]);
		expect(log.follows).toEqual([false]);
		log.append(2);
		fireEvent.click(pillOf(log.screen.container) ?? log.screen.container);
		expect(log.follows).toEqual([false, true]);
		expect(log.viewport().scrollTop).toBe(180);
	});

	test("a scroll event that moved nothing does not resume follow", () => {
		const log = setup();
		fireEvent.click(log.button("l8"));
		fireEvent.scroll(log.viewport());
		expect(log.follows).toEqual([false]);
		log.viewport().scrollTop = 100;
		fireEvent.scroll(log.viewport());
		log.viewport().scrollTop = 140;
		fireEvent.scroll(log.viewport());
		expect(log.follows).toEqual([false, true]);
	});

	test("a selection set by the parent leaves follow alone", () => {
		const log = setup({ selected: "l8" });
		log.setSelected("l9");
		flush();
		expect(log.follows).toEqual([]);
		expect(log.root().hasAttribute("data-following")).toBe(true);
	});
});

describe("LogViewer without selection props", () => {
	test("the markup is that of 1.4.2", () => {
		const screen = render(() => <LogViewer lines={LINES} label="run log" height={60} rowHeight={20} announce />);
		expect(markupOf(screen.container)).toBe(MARKUP_1_4_2);
	});
});
