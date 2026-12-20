import { afterEach, describe, expect, test } from "bun:test";
import { createSignal, flush } from "solid-js";
import { cleanup, render } from "../../test/solid";
import { OverlapFinder, type OverlapLane } from "./overlap-finder";
import type { TimeRange } from "./time-axis";

afterEach(cleanup);

const HOUR = 3_600_000;
const at = (hour: number): number => Date.UTC(2027, 0, 12) + hour * HOUR;
const span = (from: number, to: number): TimeRange => [at(from), at(to)];
const RANGE = span(6, 24);
const DURATION = 45 * 60_000;

/** The Halden fixture (Tue 12 Jan 2027): shared 13:30–14:00 + 14:30–16:00, first fit 14:30–15:15. */
const LANES: OverlapLane[] = [
	{
		id: "priya",
		name: "Priya Raman",
		place: "London",
		offsetMinutes: 0,
		available: [span(8, 18)],
		busy: [{ start: at(14), end: at(14.5), label: "1:1 with Grace" }],
	},
	{
		id: "jonas",
		name: "Jonas Weber",
		place: "Berlin",
		offsetMinutes: 60,
		available: [span(7, 16)],
		busy: [{ start: at(12), end: at(13), label: "Lunch" }],
	},
	{
		id: "mateo",
		name: "Mateo Silva",
		place: "New York",
		offsetMinutes: -300,
		available: [span(13.5, 22.5)],
		busy: [{ start: at(16), end: at(17), label: "Customer call" }],
	},
	{
		id: "noah",
		name: "Noah Kim",
		place: "Adelaide",
		offsetMinutes: 630,
		available: [span(21.5, 30.5)],
		optional: true,
	},
];

type Screen = { container: HTMLElement };

const styleOf = (element: Element | null): string =>
	(element?.getAttribute("style") ?? "").replace(/\s+/g, "").replace(/;$/, "");
const all = (screen: Screen, selector: string): HTMLElement[] => [
	...screen.container.querySelectorAll<HTMLElement>(selector),
];
const lane = (screen: Screen, id: string): HTMLElement =>
	screen.container.querySelector<HTMLElement>(`[data-lane="${id}"]`) ?? screen.container;
const text = (element: Element | null): string => element?.textContent ?? "";

const finder = (overrides: Partial<Parameters<typeof OverlapFinder>[0]> = {}) => (
	<OverlapFinder
		label="Billing API access review"
		description="45 min · Tue 12 Jan 2027"
		lanes={LANES}
		range={RANGE}
		duration={DURATION}
		{...overrides}
	/>
);

describe("OverlapFinder summary and header", () => {
	test("is a labelled group whose title is the label", () => {
		const screen = render(() => finder());
		const root = screen.container.querySelector<HTMLElement>(".overlap-finder");
		const title = screen.container.querySelector(".overlap-title");
		expect(root?.getAttribute("role")).toBe("group");
		expect(root?.getAttribute("aria-labelledby") === title?.id).toBe(true);
		expect(text(title)).toBe("Billing API access review");
		expect(text(screen.container.querySelector(".overlap-sub"))).toBe("45 min · Tue 12 Jan 2027");
	});

	test("the screen-reader summary reads the shared windows and the proposal", () => {
		const screen = render(() => finder());
		expect(text(screen.container.querySelector("p.sr-only"))).toBe(
			"Everyone required is free 13:30–14:00 and 14:30–16:00 UTC. Proposed 14:30–15:15 UTC.",
		);
	});

	test("the badge reads 2h shared and the optional lane never narrows it", () => {
		const screen = render(() => finder());
		const badge = screen.container.querySelector(".badge");
		expect(text(badge)).toBe("2h shared");
		expect(badge?.classList.contains("badge-success")).toBe(true);
	});

	test("lanes with no shared time show the warning badge, no band and no proposal", () => {
		const morning: OverlapLane = { id: "am", name: "Early Riser", offsetMinutes: 0, available: [span(8, 12)] };
		const evening: OverlapLane = { id: "pm", name: "Night Owl", offsetMinutes: 0, available: [span(14, 20)] };
		const screen = render(() => finder({ lanes: [morning, evening] }));
		const badge = screen.container.querySelector(".badge");
		expect(text(badge)).toBe("No shared time");
		expect(badge?.classList.contains("badge-warning")).toBe(true);
		expect(all(screen, ".overlap-band").length).toBe(0);
		expect(all(screen, ".overlap-proposal").length).toBe(0);
		expect(text(screen.container.querySelector("p.sr-only"))).toBe("No time is shared by everyone required.");
	});
});

describe("OverlapFinder geometry", () => {
	test("each shared window is one band positioned from the server-rendered vars", () => {
		const screen = render(() => finder());
		const bands = all(screen, ".overlap-band").map((band) => styleOf(band));
		expect(bands).toEqual([
			"--time-axis-at:41.6667%;--overlap-size:2.7778%",
			"--time-axis-at:47.2222%;--overlap-size:8.3333%",
		]);
	});

	test("the proposal box and its time pill come from the first fit", () => {
		const screen = render(() => finder());
		expect(styleOf(screen.container.querySelector(".overlap-proposal"))).toBe(
			"--time-axis-at:47.2222%;--overlap-size:4.1667%",
		);
		expect(text(screen.container.querySelector(".overlap-proposal-label"))).toBe("14:30–15:15");
	});

	test("a controlled proposal moves the box and the local times", () => {
		const [proposal, setProposal] = createSignal<TimeRange | null>(span(14.5, 15.25));
		// A getter keeps the prop reactive through the helper's spread.
		const screen = render(() =>
			finder({
				get proposal() {
					return proposal();
				},
			}),
		);
		expect(text(lane(screen, "priya").querySelector(".overlap-meta b"))).toBe("14:30");
		setProposal(span(15.25, 16));
		flush();
		expect(styleOf(screen.container.querySelector(".overlap-proposal"))).toBe(
			"--time-axis-at:51.3889%;--overlap-size:4.1667%",
		);
		expect(text(screen.container.querySelector(".overlap-proposal-label"))).toBe("15:15–16:00");
		expect(text(lane(screen, "priya").querySelector(".overlap-meta b"))).toBe("15:15");
	});

	test("proposal null draws no proposal and the meta lines show the local time at the range start", () => {
		const screen = render(() => finder({ proposal: null }));
		expect(all(screen, ".overlap-proposal").length).toBe(0);
		expect(text(lane(screen, "jonas").querySelector(".overlap-meta b"))).toBe("07:00");
		expect(text(screen.container.querySelector(".overlap-caption"))).toBe("UTC");
	});

	test("defaultProposal is used while proposal is undefined", () => {
		const screen = render(() => finder({ defaultProposal: span(13.5, 14) }));
		expect(text(screen.container.querySelector(".overlap-proposal-label"))).toBe("13:30–14:00");
	});

	test("the busy segment carries its label as a title, and segments outside the range are dropped", () => {
		const screen = render(() => finder());
		expect(lane(screen, "jonas").querySelector(".overlap-busy")?.getAttribute("title")).toBe("Lunch");
		const clipped = render(() =>
			finder({ lanes: [{ id: "x", name: "Far Away", offsetMinutes: 0, available: [span(30, 36)] }] }),
		);
		expect(clipped.container.querySelectorAll(".overlap-work").length).toBe(0);
	});

	test("an overnight shift is clipped at the range end", () => {
		const screen = render(() => finder());
		expect(styleOf(lane(screen, "noah").querySelector(".overlap-work"))).toBe(
			"--time-axis-at:86.1111%;--overlap-size:13.8889%",
		);
	});

	test("in-bar local labels use the lane's clock, drop :00 and skip ticks near the proposal or on busy time", () => {
		const screen = render(() => finder());
		const labels = (id: string) => [...lane(screen, id).querySelectorAll(".overlap-local")].map((el) => text(el));
		// Interior ticks: 09 12 15 18 21. The proposal's midpoint is 14:52, so only 15 is within
		// an hour of it and drops out; the rest are read on each lane's own clock.
		expect(labels("priya")).toEqual(["09", "12", "18", "21"]);
		// Jonas's lunch (12:00–13:00 UTC) sits on the 12 tick, so that lane's "13" is omitted rather
		// than printed over the hatch.
		expect(labels("jonas")).toEqual(["10", "19", "22"]);
		expect(labels("noah")).toEqual(["19:30", "22:30", "04:30", "07:30"]);
	});

	test("the axis hides the labels near the proposal in both the wide and narrow copies", () => {
		const screen = render(() => finder());
		const hidden = (selector: string) =>
			all(screen, `${selector} .time-axis-tick`)
				.filter((tick) => tick.hasAttribute("data-hidden"))
				.map((tick) => text(tick.querySelector(".time-axis-label")));
		expect(hidden(".overlap-axis-wide")).toEqual(["15"]);
		expect(hidden(".overlap-axis-narrow")).toEqual(["12", "15", "18"]);
	});
});

describe("OverlapFinder people", () => {
	test("meta lines show each person's local time at the proposal, with day shifts", () => {
		const screen = render(() => finder());
		const meta = (id: string) => text(lane(screen, id).querySelector(".overlap-meta"));
		expect(meta("priya")).toBe("London · 14:30");
		expect(meta("jonas")).toBe("Berlin · 15:30");
		expect(meta("mateo")).toBe("New York · 09:30");
		expect(meta("noah")).toBe("Adelaide · 01:00Wed");
	});

	test("the weekday follows the locale", () => {
		const screen = render(() => finder({ locale: "ja-JP" }));
		expect(text(lane(screen, "noah").querySelector(".overlap-day"))).toBe("水");
	});

	test("the name splits on its last space; a single word is never cut", () => {
		const solo: OverlapLane = { id: "solo", name: "Cher", offsetMinutes: 0, available: [span(8, 18)] };
		const screen = render(() => finder({ lanes: [...LANES, solo] }));
		expect(text(lane(screen, "priya").querySelector(".overlap-first"))).toBe("Priya");
		expect(text(lane(screen, "priya").querySelector(".overlap-last"))).toBe(" Raman");
		expect(text(lane(screen, "solo").querySelector(".overlap-first"))).toBe("Cher");
		expect(lane(screen, "solo").querySelector(".overlap-last")).toBeNull();
	});

	test("optional lanes sit under the divider, after the required ones", () => {
		const screen = render(() => finder());
		const lists = all(screen, "ul.overlap-lanes");
		expect(lists.map((list) => list.querySelectorAll("li").length)).toEqual([3, 1]);
		expect(text(screen.container.querySelector(".overlap-divider-label"))).toBe("optional");
		expect(screen.container.querySelector("[data-lane='noah']")?.closest("ul") === lists.at(1)).toBe(true);
	});

	test("only lanes that are not free get a marker, and the moon marks the off-hours one", () => {
		const screen = render(() => finder());
		expect(all(screen, ".overlap-marker").length).toBe(1);
		expect(lane(screen, "noah").querySelector(".overlap-marker .icon")).not.toBeNull();
		expect(lane(screen, "priya").querySelector(".overlap-marker")).toBeNull();
	});

	test("a busy lane is marked without a glyph", () => {
		const screen = render(() => finder({ proposal: span(13.75, 14.25) }));
		expect(lane(screen, "priya").getAttribute("data-state")).toBe("busy");
		expect(lane(screen, "priya").querySelector(".overlap-marker")).not.toBeNull();
		expect(lane(screen, "priya").querySelector(".overlap-marker .icon")).toBeNull();
	});
});

describe("OverlapFinder accessibility", () => {
	test("each lane carries its hours, busy time and state as screen-reader text", () => {
		const screen = render(() => finder());
		expect(text(lane(screen, "priya").querySelector(".sr-only"))).toBe(
			"Working 08:00–18:00 UTC. Busy 14:00–14:30: 1:1 with Grace. Free at the proposed time.",
		);
		expect(text(lane(screen, "noah").querySelector(".sr-only"))).toBe(
			"Optional. Working 21:30–24:00 UTC. Outside working hours at the proposed time.",
		);
	});

	test("the bars, bands, proposal and axis are aria-hidden; the lanes are a list", () => {
		const screen = render(() => finder());
		expect(all(screen, ".overlap-cell").every((cell) => cell.getAttribute("aria-hidden") === "true")).toBe(true);
		expect(screen.container.querySelector(".overlap-overlay")?.getAttribute("aria-hidden")).toBe("true");
		expect(screen.container.querySelector(".overlap-axis-cell")?.getAttribute("aria-hidden")).toBe("true");
		expect(screen.container.querySelector(".overlap-legend")?.getAttribute("aria-hidden")).toBe("true");
		expect(all(screen, "ul.overlap-lanes > li").length).toBe(4);
	});

	test("the avatar is hidden from the accessibility tree: the name is read once", () => {
		const screen = render(() => finder());
		expect(lane(screen, "priya").querySelector(".avatar")?.getAttribute("aria-hidden")).toBe("true");
	});
});

describe("OverlapFinder actions, text and class", () => {
	test("the actions slot renders in the footer, and the footer is empty without it", () => {
		const without = render(() => finder());
		expect(without.container.querySelector(".overlap-actions")).toBeNull();
		cleanup();
		const screen = render(() => finder({ actions: <button type="button">Other slots</button> }));
		expect(text(screen.container.querySelector(".overlap-actions button"))).toBe("Other slots");
	});

	test("text overrides replace the badge, legend and summary wording", () => {
		const screen = render(() =>
			finder({ text: { shared: "{d} gemeinsam", working: "Arbeitszeit", summaryProposal: "Vorschlag {range}." } }),
		);
		expect(text(screen.container.querySelector(".badge"))).toBe("2h gemeinsam");
		expect(text(screen.container.querySelector(".overlap-legend span"))).toBe("Arbeitszeit");
		expect(text(screen.container.querySelector("p.sr-only"))).toContain("Vorschlag 14:30–15:15 UTC.");
	});

	test("an axis offset relabels the axis and the pill", () => {
		const screen = render(() => finder({ axisOffsetMinutes: 60, axisLabel: "CET" }));
		expect(text(screen.container.querySelector(".overlap-caption"))).toBe("CET · local at 15:30");
		expect(text(screen.container.querySelector(".overlap-proposal-label"))).toBe("15:30–16:15");
	});

	test("class and attributes pass through", () => {
		const screen = render(() => finder({ class: "mine", id: "of" }));
		const root = screen.container.querySelector(".overlap-finder");
		expect(root?.classList.contains("mine")).toBe(true);
		expect(root?.id).toBe("of");
	});
});

describe("OverlapFinder around a DST change", () => {
	test("a range spanning London's 28 Mar 2027 change renders from resolved offsets without throwing", () => {
		const night: TimeRange = [Date.UTC(2027, 2, 27, 18), Date.UTC(2027, 2, 28, 6)];
		const london: OverlapLane = {
			id: "london",
			name: "Priya Raman",
			place: "London",
			offsetMinutes: 0,
			available: [[Date.UTC(2027, 2, 27, 20), Date.UTC(2027, 2, 28, 5)]],
		};
		const paris: OverlapLane = { ...london, id: "paris", name: "Jonas Weber", offsetMinutes: 60 };
		const screen = render(() => finder({ lanes: [london, paris], range: night, duration: HOUR }));
		expect(all(screen, ".overlap-band").length).toBe(1);
		expect(text(lane(screen, "paris").querySelector(".overlap-meta b"))).toBe("21:00");
	});
});
