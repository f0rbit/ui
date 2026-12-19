import { afterEach, describe, expect, test } from "bun:test";
import { createSignal, flush } from "solid-js";
import { cleanup, fireEvent, render } from "../../test/solid";
import { LogViewer, type LogLine } from "./log-viewer";

afterEach(cleanup);

const line = (n: number, tag = "l"): LogLine => ({
	id: `${tag}${String(n)}`,
	text: `stage staging: step ${tag}${String(n)} ok`,
	level: n % 11 === 4 ? "warn" : "info",
	time: `12:04:${String(n % 60).padStart(2, "0")}.000`,
});

const linesOf = (count: number, tag = "l"): LogLine[] => Array.from({ length: count }, (_, i) => line(i, tag));

const renderLog = (lines: readonly LogLine[], extra: Record<string, unknown> = {}) => {
	const props = { lines, label: "run log", height: 60, rowHeight: 20, ...extra };
	const screen = render(() => <LogViewer {...props} />);
	const root = screen.container.firstElementChild as HTMLElement;
	const scroller = screen.container.querySelector(".log-viewer-viewport") as HTMLDivElement;
	const list = screen.container.querySelector(".log-viewer-lines") as HTMLOListElement;
	return { screen, root, scroller, list };
};

const lisOf = (screen: { container: HTMLElement }): Array<Element> => [...screen.container.querySelectorAll("li")];

describe("LogViewer windowing", () => {
	test("defaultFollow renders the LAST window (SSR shape)", () => {
		const { screen, root, scroller, list } = renderLog(linesOf(40), { defaultFollow: true });
		// count 40 · height 60 · rowHeight 20 → max scrollTop 740, window 35–40, padTop 680
		const rendered = lisOf(screen);
		expect(rendered.length).toBe(6);
		expect(rendered.at(0)?.getAttribute("aria-posinset")).toBe("35");
		expect(rendered.at(-1)?.getAttribute("aria-posinset")).toBe("40");
		for (const li of rendered) expect(li.getAttribute("aria-setsize")).toBe("40");
		expect(list.getAttribute("style")).toContain("680px");
		expect(list.getAttribute("style")).not.toContain("460px");
		expect(scroller.scrollTop).toBe(740);
		expect(scroller.tabIndex).toBe(0);
		expect(root.hasAttribute("data-following")).toBe(true);
		expect(scroller.getAttribute("style")).toContain("60px");
		expect(scroller.getAttribute("style")).toContain("20px");
		expect(scroller.getAttribute("role")).toBe("region");
		expect(scroller.getAttribute("aria-label")).toBe("run log");
	});

	test("starting unfollowed renders the first window", () => {
		const { screen, root, scroller, list } = renderLog(linesOf(40), { defaultFollow: false });
		const rendered = lisOf(screen);
		expect(rendered.length).toBe(6);
		expect(rendered.at(0)?.getAttribute("aria-posinset")).toBe("1");
		expect(list.getAttribute("style")).toContain("680px");
		expect(root.hasAttribute("data-following")).toBe(false);
		expect(scroller.scrollTop).toBe(0);
	});

	test("follow cycle: unfollow on a scroll toward the start, re-follow at the end", () => {
		const { screen, root, scroller } = renderLog(linesOf(40));
		expect(root.hasAttribute("data-following")).toBe(true);
		scroller.scrollTop = 300;
		fireEvent.scroll(scroller);
		expect(root.hasAttribute("data-following")).toBe(false);
		const rendered = lisOf(screen);
		expect(rendered.at(0)?.getAttribute("aria-posinset")).toBe("13");
		scroller.scrollTop = 740;
		fireEvent.scroll(scroller);
		expect(root.hasAttribute("data-following")).toBe(true);
		const last = lisOf(screen);
		expect(last.at(0)?.getAttribute("aria-posinset")).toBe("35");
		expect(scroller.scrollTop).toBe(740);
	});

	test("appending while following keeps the viewport at the bottom", () => {
		const base = linesOf(40);
		const [lines, setLines] = createSignal<readonly LogLine[]>(base);
		const screen = render(() => <LogViewer lines={lines()} label="run log" height={60} rowHeight={20} />);
		const scroller = screen.container.querySelector(".log-viewer-viewport") as HTMLDivElement;
		expect(scroller.scrollTop).toBe(740);
		setLines([...base, ...linesOf(20, "n")]);
		flush();
		// count 60 → max scrollTop 1140
		expect(scroller.scrollTop).toBe(1140);
		expect(screen.container.querySelector(".log-viewer-pill") === null).toBe(true);
		expect(lisOf(screen).at(0)?.getAttribute("aria-posinset")).toBe("55");
	});

	test("a scroll inside one band keeps the same <li> nodes", () => {
		const { screen, scroller } = renderLog(linesOf(40), { defaultFollow: false });
		scroller.scrollTop = 202;
		fireEvent.scroll(scroller);
		const before = lisOf(screen);
		scroller.scrollTop = 206;
		fireEvent.scroll(scroller);
		const after = lisOf(screen);
		expect(after.length).toBe(before.length);
		expect(after.at(0) === before.at(0)).toBe(true);
		expect(after.at(-1) === before.at(-1)).toBe(true);
	});
});

describe("LogViewer jump pill", () => {
	test("appears with the unseen count after appending while unfollowed, click jumps and hides it", () => {
		const base = linesOf(40);
		const [lines, setLines] = createSignal<readonly LogLine[]>(base);
		const screen = render(() => (
			<LogViewer lines={lines()} label="run log" height={60} rowHeight={20} defaultFollow={false} />
		));
		const scroller = screen.container.querySelector(".log-viewer-viewport") as HTMLDivElement;
		setLines([...base, ...linesOf(24, "n")]);
		flush();
		const pill = screen.container.querySelector(".log-viewer-pill") as HTMLButtonElement;
		expect(pill instanceof HTMLButtonElement).toBe(true);
		expect(pill.textContent).toContain("24 new lines");
		expect(pill.querySelector("svg") === null).toBe(false);
		fireEvent.click(pill);
		// count 64 → max scrollTop 1220
		expect(scroller.scrollTop).toBe(1220);
		expect(screen.container.querySelector(".log-viewer-pill") === null).toBe(true);
		expect((screen.container.firstElementChild as HTMLElement).hasAttribute("data-following")).toBe(true);
	});

	test("no pill while unfollowed but nothing unseen", () => {
		const { screen } = renderLog(linesOf(40), { defaultFollow: false });
		expect(screen.container.querySelector(".log-viewer-pill") === null).toBe(true);
	});

	test("controlled follow reports without following", () => {
		const calls: Array<boolean> = [];
		const { root, scroller } = renderLog(linesOf(40), {
			follow: false,
			onFollowChange: (following: boolean) => {
				calls.push(following);
			},
		});
		scroller.scrollTop = 740;
		fireEvent.scroll(scroller);
		expect(calls).toEqual([true]);
		expect(root.hasAttribute("data-following")).toBe(false);
	});
});

describe("LogViewer lines", () => {
	test("renders the 5:A anatomy: no · time · level word in tone text · message", () => {
		const lines: LogLine[] = [
			{ id: "a", text: "pulse /summary slow: 1840 ms", level: "warn", time: "12:04:03.880" },
			{ id: "b", text: "vault messages.create → 529 overloaded", level: "error", time: "12:04:05.551" },
			{ id: "c", text: "grants.check anthropic:messages → granted", time: "12:04:01.140" },
		];
		const { screen } = renderLog(lines);
		const rendered = lisOf(screen);
		const level = rendered.at(0)?.querySelector(".log-viewer-level");
		expect(level?.textContent).toBe("warn");
		expect(level?.className).toContain("log-viewer-level-warn");
		expect(rendered.at(1)?.querySelector(".log-viewer-level")?.className).toContain("log-viewer-level-error");
		expect(rendered.at(2)?.querySelector(".log-viewer-level") === null).toBe(true);
		expect(rendered.at(0)?.querySelector(".log-viewer-time")?.textContent).toBe("12:04:03.880");
		expect(rendered.at(0)?.querySelector(".log-viewer-no")?.textContent).toBe("1");
		expect(rendered.at(0)?.querySelector(".log-viewer-msg")?.textContent).toBe("pulse /summary slow: 1840 ms");
	});

	test("lineNumbers={false} drops the gutter", () => {
		const { screen } = renderLog(linesOf(4), { lineNumbers: false });
		expect(screen.container.querySelector(".log-viewer-no") === null).toBe(true);
	});

	test("highlight wraps case-insensitive matches in <mark> and keeps the text", () => {
		const { screen } = renderLog(linesOf(4), { highlight: "STAGING" });
		const marks = [...screen.container.querySelectorAll("mark")];
		expect(marks.length).toBe(4);
		expect(marks.at(0)?.textContent).toBe("staging");
		const msg = screen.container.querySelector(".log-viewer-msg");
		expect(msg?.textContent).toBe(linesOf(4).at(0)?.text);
	});

	test("announce toggles role=log on the line list", () => {
		const { list } = renderLog(linesOf(4), { announce: true });
		expect(list.getAttribute("role")).toBe("log");
		const plain = renderLog(linesOf(4));
		expect(plain.list.getAttribute("role") === null).toBe(true);
	});
});

describe("LogViewer empty", () => {
	test("renders the empty slot through slot() when there are no lines", () => {
		const { screen } = renderLog([], { empty: <p class="custom-empty">Nothing yet</p> });
		expect(screen.container.textContent).toContain("Nothing yet");
		expect(screen.container.querySelector(".log-viewer-viewport") === null).toBe(true);
		expect(screen.container.querySelector(".custom-empty") === null).toBe(false);
	});

	test("default empty text without the slot", () => {
		const { screen } = renderLog([]);
		expect(screen.container.textContent).toContain("No lines");
	});
});
