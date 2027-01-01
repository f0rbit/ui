import { afterEach, describe, expect, test } from "bun:test";
import { flush } from "solid-js";
import { cleanup, fireEvent, render } from "../../test/solid";
import { Waterfall, type WaterfallSpan } from "./waterfall";

afterEach(cleanup);

const SPANS: WaterfallSpan[] = [
	{ id: "root", label: "run", start: 0, duration: 100, children: [{ id: "a", label: "step", start: 0, duration: 50 }] },
];

const tick = (percent: number, label: string, edge = ""): string =>
	`<div class="time-axis-tick"${edge} style="--time-axis-at: ${String(percent)}%;"><span class="time-axis-mark"></span><span class="time-axis-label">${label}</span></div>`;

const lane = (label: string, size: number): string =>
	`<td class="waterfall-lane" role="gridcell" data-waterfall-cell="1" aria-label="starts at 0 ms, lasts ${label}" tabindex="-1"><span class="waterfall-bar" aria-hidden="true" style="--waterfall-start: 0%; --waterfall-size: ${String(size)}%;"></span><span class="waterfall-dur" style="--waterfall-end: ${String(size)}%;">${label}</span></td>`;

const MARKUP_1_4_2 = [
	'<div class="waterfall"><table class="waterfall-table" role="treegrid" aria-label="run trace">',
	'<thead role="rowgroup"><tr class="waterfall-row waterfall-head">',
	'<th scope="col" role="columnheader" class="waterfall-rh waterfall-rh-head">span</th>',
	'<th scope="col" role="columnheader" class="waterfall-axis-cell" aria-label="time">',
	'<div class="time-axis" aria-hidden="true">',
	tick(0, "0 ms", ' data-edge="start"'),
	tick(25, "25 ms"),
	tick(50, "50 ms"),
	tick(75, "75 ms"),
	tick(100, "100 ms", ' data-edge="end"'),
	'</div></th></tr></thead><tbody role="rowgroup">',
	'<tr role="row" class="waterfall-row" data-waterfall-id="root" aria-level="1" aria-posinset="1" aria-setsize="1" aria-expanded="true" aria-selected="false" tabindex="0">',
	'<th scope="row" role="rowheader" class="waterfall-rh" data-waterfall-cell="0" tabindex="-1"><div class="waterfall-rh-body">',
	'<span class="waterfall-guides" aria-hidden="true"></span>',
	'<button class="btn btn-ghost btn-sm btn-icon waterfall-toggle" tabindex="-1" aria-label="Collapse"><span class="btn-label">',
	'<svg viewBox="0 0 24 24" width="0.75em" height="0.75em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="icon chevron active"><path d="m9 18 6-6-6-6"></path></svg>',
	'</span></button><span class="waterfall-label">run</span></div></th>',
	lane("100 ms", 100),
	"</tr>",
	'<tr role="row" class="waterfall-row" data-waterfall-id="a" aria-level="2" aria-posinset="1" aria-setsize="1" aria-selected="false" tabindex="-1">',
	'<th scope="row" role="rowheader" class="waterfall-rh" data-waterfall-cell="0" tabindex="-1"><div class="waterfall-rh-body">',
	'<span class="waterfall-guides" aria-hidden="true"><span class="waterfall-guide waterfall-guide-corner"></span></span>',
	'<span class="waterfall-toggle-spacer" aria-hidden="true"></span><span class="waterfall-label">step</span></div></th>',
	lane("50 ms", 50),
	"</tr></tbody></table></div>",
].join("");

/** Solid's comment anchors are not markup anyone sees. */
const markupOf = (container: HTMLElement): string => container.innerHTML.replace(/<!--[^>]*-->/g, "");

const STEPS: WaterfallSpan[] = [
	{
		id: "root",
		label: "run",
		start: 0,
		duration: 100,
		children: [
			{ id: "a", label: "lint", start: 0, duration: 50 },
			{ id: "b", label: "review", start: 50, duration: 50 },
		],
	},
];

const setup = (follows: boolean) => {
	const picks: Array<string | null> = [];
	const screen = render(() => (
		<Waterfall
			spans={STEPS}
			label="run trace"
			selectionFollowsFocus={follows}
			onSelectedChange={(id) => picks.push(id)}
		/>
	));
	const row = (id: string) =>
		screen.container.querySelector<HTMLElement>(`tr[data-waterfall-id="${id}"]`) ?? screen.container;
	const focus = (id: string) => {
		row(id).focus();
		flush();
	};
	const key = (name: string, init: KeyboardEventInit = {}) =>
		fireEvent.keyDown(document.activeElement ?? screen.container, { key: name, ...init });
	const selected = () =>
		[...screen.container.querySelectorAll('tr[aria-selected="true"]')].map((el) =>
			el.getAttribute("data-waterfall-id"),
		);
	return { row, focus, key, selected, picks };
};

describe("Waterfall selectionFollowsFocus", () => {
	test("arrows, Home and End select the row they move to", () => {
		const trace = setup(true);
		trace.focus("root");
		expect(trace.picks).toEqual([]);
		trace.key("ArrowDown");
		trace.key("End");
		trace.key("ArrowUp");
		trace.key("Home");
		expect(trace.picks).toEqual(["a", "b", "a", "root"]);
		expect(trace.selected()).toEqual(["root"]);
	});

	test("a key that stays on the row neither selects nor clears", () => {
		const trace = setup(true);
		trace.focus("root");
		trace.key("ArrowUp");
		trace.key("Home");
		trace.key("ArrowRight");
		trace.key("ArrowRight");
		expect(trace.picks).toEqual([]);
		trace.key("ArrowDown");
		expect(trace.picks).toEqual(["a"]);
		trace.key("Escape");
		trace.key("Enter");
		expect(trace.picks).toEqual(["a", null]);
	});

	test("type-ahead and the move to a parent select too", () => {
		const trace = setup(true);
		trace.focus("root");
		trace.key("r");
		trace.key("ArrowLeft");
		expect(trace.picks).toEqual(["b", "root"]);
	});

	test("off, only Enter or Space select", () => {
		const trace = setup(false);
		trace.focus("root");
		trace.key("ArrowDown");
		trace.key("End");
		trace.key("Home");
		expect(trace.picks).toEqual([]);
		trace.key(" ");
		expect(trace.picks).toEqual(["root"]);
	});
});

describe("Waterfall labelHeader", () => {
	test("names the label column", () => {
		const screen = render(() => <Waterfall spans={STEPS} label="run trace" labelHeader="Step" />);
		expect(
			screen
				.getAllByRole("columnheader")
				.map((el) => el.textContent)
				.at(0),
		).toBe("Step");
		expect(screen.getByRole("columnheader", { name: "Step" }).className).toContain("waterfall-rh-head");
		const root = screen.container.firstElementChild;
		expect([root?.hasAttribute("labelHeader"), root?.hasAttribute("labelheader")]).toEqual([false, false]);
	});
});

describe("Waterfall without the new props", () => {
	test("the markup is that of 1.4.2", () => {
		const screen = render(() => <Waterfall spans={SPANS} label="run trace" />);
		expect(markupOf(screen.container)).toBe(MARKUP_1_4_2);
	});
});
