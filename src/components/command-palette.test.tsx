import { afterEach, describe, expect, test } from "bun:test";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { cleanup, fireEvent, render, within } from "../../test/solid";
import {
	CommandPalette,
	type CommandPaletteCommand,
	type CommandPaletteOrder,
	type CommandPaletteQueryAction,
} from "./command-palette";
import { Kbd } from "./kbd";

afterEach(cleanup);

const commands = (): CommandPaletteCommand[] => [
	{ id: "search", label: "Search items…", shortcut: <Kbd>/</Kbd> },
	{
		id: "mark-read",
		label: "Mark all read",
		group: "Feed",
		shortcut: (
			<>
				<Kbd>⇧</Kbd>
				<Kbd>A</Kbd>
			</>
		),
		keywords: "read feed",
	},
	{ id: "refresh", label: "Refresh all sources", group: "Feed", shortcut: <Kbd>R</Kbd> },
	{ id: "subscribe", label: "Subscribe…", group: "Source", shortcut: <Kbd>S</Kbd>, keywords: "add source" },
	{ id: "unsubscribe", label: "Unsubscribe current source", group: "Source", disabled: true },
	{ id: "width", label: "Toggle reader width", group: "View", shortcut: <Kbd>W</Kbd> },
];

const commandIds = ["search", "mark-read", "refresh", "subscribe", "unsubscribe", "width"];

// The mockup's input order: Actions → Go to → Items.
const rankedCommands = (): CommandPaletteCommand[] => [
	{ id: "toggle-bold", label: "Toggle bold", group: "Actions" },
	{ id: "copy", label: "Copy to clipboard", group: "Actions" },
	{ id: "bookmarks", label: "Bookmarks", group: "Go to" },
	{ id: "inbox", label: "Inbox", group: "Go to" },
	{ id: "boston", label: "Boston recap", group: "Items" },
];

// The mockup's 0–3 rank: prefix 0, word-prefix 1, substring 2, subsequence 3.
// Substring is checked against the leading word only — that is what reproduces
// the mockup's published scores for "bo": Bookmarks 0, Boston recap 0,
// Toggle bold 1, Inbox 2, Copy to clipboard 3 ("clipboard" also contains "bo",
// so a whole-label substring check would rank it 2 and reorder the list).
const mockupRank = (query: string, command: CommandPaletteCommand): number | null => {
	if (query === "") return 0;
	const needle = query.toLowerCase();
	const label = command.label.toLowerCase();
	const words = label.split(" ");
	if (label.startsWith(needle)) return 0;
	if (words.some((word) => word.startsWith(needle))) return 1;
	if (words.at(0)?.includes(needle)) return 2;
	let at = 0;
	for (const ch of needle) {
		at = label.indexOf(ch, at);
		if (at === -1) return null;
		at += 1;
	}
	return 3;
};

type PaletteOverrides = {
	commands?: () => readonly CommandPaletteCommand[];
	rank?: (query: string, command: CommandPaletteCommand) => number | null;
	order?: CommandPaletteOrder;
	emptyState?: JSX.Element;
};

type HarnessProps = {
	commands: readonly CommandPaletteCommand[];
	rank?: (query: string, command: CommandPaletteCommand) => number | null;
	order?: CommandPaletteOrder;
	emptyState?: JSX.Element;
	events: string[];
};

function PaletteHarness(props: HarnessProps) {
	const [open, setOpen] = createSignal(true);
	return (
		<>
			<button type="button" onClick={() => setOpen((value) => !value)}>
				toggle
			</button>
			<CommandPalette
				open={open()}
				onClose={() => {
					props.events.push("close");
					setOpen(false);
				}}
				onRun={(command) => {
					props.events.push(`run:${command.id}`);
				}}
				commands={props.commands}
				rank={props.rank}
				order={props.order}
				emptyState={props.emptyState}
			/>
		</>
	);
}

const openPalette = (overrides: PaletteOverrides = {}) => {
	const events: string[] = [];
	const rendered = render(() => {
		// Built inside the render root so the fixture's Kbd components get an owner.
		const fixture = (overrides.commands ?? commands)();
		return (
			<PaletteHarness
				commands={fixture}
				rank={overrides.rank}
				order={overrides.order}
				emptyState={overrides.emptyState}
				events={events}
			/>
		);
	});
	// The palette is portalled to document.body, outside the render container.
	const screen = within(rendered.baseElement);
	const input = screen.getByRole("combobox");
	const baseId = screen.getByRole("listbox").id.replace(/-list$/, "");
	return { screen, base: rendered.baseElement, events, input, baseId };
};

const optionIds = (base: HTMLElement) =>
	Array.from(base.querySelectorAll<HTMLElement>('[role="option"]')).map((el) => el.id);

const groupLabels = (base: HTMLElement) =>
	Array.from(base.querySelectorAll<HTMLElement>(".command-palette-group-label")).map((el) => el.textContent);

describe("CommandPalette", () => {
	test("the input is a combobox that points at the labelled listbox", () => {
		const { screen, input } = openPalette();
		const listbox = screen.getByRole("listbox", { name: "Command palette" });
		expect(input.getAttribute("aria-controls")).toBe(listbox.id);
		expect(input.getAttribute("aria-expanded")).toBe("true");
		expect(input.getAttribute("aria-autocomplete")).toBe("list");
		expect(input.getAttribute("placeholder")).toBe("Type a command…");
	});

	test("the input receives focus on open", () => {
		const { input } = openPalette();
		expect(document.activeElement === input).toBe(true);
	});

	test("an empty query lists everything: ungrouped first, then groups by first appearance", () => {
		const { screen, base, baseId } = openPalette();
		expect(optionIds(base)).toEqual(commandIds.map((id) => `${baseId}-${id}`));
		expect(groupLabels(base)).toEqual(["Feed", "Source", "View"]);
		const firstGroup = base.querySelector<HTMLElement>('[role="group"]');
		expect(firstGroup?.getAttribute("aria-labelledby")).toBe(firstGroup?.querySelector(".group-label")?.id);
		// Group titles are not options.
		expect(screen.queryByRole("option", { name: "Feed" }) === null).toBe(true);
	});

	test("typing filters case-insensitively over label and keywords, and empty groups disappear", () => {
		const { screen, base, input } = openPalette();

		fireEvent.input(input, { target: { value: "MARK" } });
		expect(screen.getByRole("option", { name: /Mark all read/ })).toBeDefined();
		expect(screen.queryByRole("option", { name: /Refresh all sources/ }) === null).toBe(true);
		expect(groupLabels(base)).toEqual(["Feed"]);

		fireEvent.input(input, { target: { value: "add" } });
		// "add" only appears in Subscribe's keywords, not its label.
		expect(screen.getAllByRole("option").length).toBe(1);
		expect(screen.getByRole("option", { name: /Subscribe/ })).toBeDefined();

		// Filtering resets the highlight to the first enabled match.
		expect(screen.getByRole("option", { name: /Subscribe/ }).getAttribute("aria-selected")).toBe("true");
	});

	test("ArrowDown and ArrowUp move aria-activedescendant, wrap and land on enabled rows only", () => {
		const { screen, input } = openPalette();
		const descendant = () => input.getAttribute("aria-activedescendant");
		const idOf = (name: RegExp) => screen.getByRole("option", { name }).id;

		expect(descendant()).toBe(idOf(/Search items/));
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(descendant()).toBe(idOf(/Mark all read/));
		fireEvent.keyDown(input, { key: "ArrowDown" });
		fireEvent.keyDown(input, { key: "ArrowDown" });
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(descendant()).toBe(idOf(/Toggle reader width/));
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(descendant()).toBe(idOf(/Search items/));
		fireEvent.keyDown(input, { key: "ArrowUp" });
		expect(descendant()).toBe(idOf(/Toggle reader width/));
		expect(screen.getByRole("option", { name: /Toggle reader width/ }).getAttribute("aria-selected")).toBe("true");
	});

	test("ArrowDown never lands on a disabled row", () => {
		const { screen, input } = openPalette();
		fireEvent.input(input, { target: { value: "source" } });
		const descendant = () => input.getAttribute("aria-activedescendant");
		const idOf = (name: RegExp) => screen.getByRole("option", { name }).id;
		const disabledId = idOf(/Unsubscribe/);
		for (let i = 0; i < 6; i += 1) {
			fireEvent.keyDown(input, { key: "ArrowDown" });
			expect(descendant()).not.toBe(disabledId);
		}
		expect(descendant()).toBe(idOf(/Refresh all sources/));
	});

	test("Enter runs the highlighted command, then closes", () => {
		const { screen, events, input } = openPalette();
		fireEvent.keyDown(input, { key: "Enter" });
		expect(events).toEqual(["run:search", "close"]);
		expect(screen.queryByRole("combobox") === null).toBe(true);
	});

	test("Enter with no matches does nothing", () => {
		const { events, input } = openPalette();
		fireEvent.input(input, { target: { value: "zzz" } });
		fireEvent.keyDown(input, { key: "Enter" });
		expect(events).toEqual([]);
	});

	test("the pointer highlights enabled rows and runs them on click; disabled rows ignore both", () => {
		const { screen, events, input } = openPalette();
		const disabled = screen.getByRole("option", { name: /Unsubscribe/ });
		fireEvent.pointerMove(disabled);
		fireEvent.click(disabled, { detail: 1 });
		expect(events).toEqual([]);
		expect(input.getAttribute("aria-activedescendant")).toBe(screen.getByRole("option", { name: /Search items/ }).id);

		const refresh = screen.getByRole("option", { name: /Refresh all sources/ });
		fireEvent.pointerMove(refresh);
		expect(input.getAttribute("aria-activedescendant")).toBe(refresh.id);
		fireEvent.click(refresh, { detail: 1 });
		expect(events).toEqual(["run:refresh", "close"]);
	});

	test("no matches shows the default empty state and clears aria-activedescendant", () => {
		const { screen, input } = openPalette();
		fireEvent.input(input, { target: { value: "zzz" } });
		expect(screen.getByText("No matches")).toBeDefined();
		expect(screen.queryByRole("option") === null).toBe(true);
		expect(input.getAttribute("aria-activedescendant")).toBeNull();
	});

	test("a custom emptyState is rendered instead of the default", () => {
		const { screen, input } = openPalette({ emptyState: <div>Nothing here</div> });
		fireEvent.input(input, { target: { value: "zzz" } });
		expect(screen.getByText("Nothing here")).toBeDefined();
		expect(screen.queryByText("No matches") === null).toBe(true);
	});

	test("a custom rank replaces the substring match, and null hides", () => {
		const { screen, input } = openPalette({
			rank: (query, command) => (query !== "" && command.id === query ? 0 : null),
		});
		fireEvent.input(input, { target: { value: "mark-read" } });
		expect(screen.getAllByRole("option").length).toBe(1);
		expect(screen.getByRole("option", { name: /Mark all read/ })).toBeDefined();

		// The default substring match is gone: "Mark" matches no id, and a null
		// score hides everything.
		fireEvent.input(input, { target: { value: "Mark" } });
		expect(screen.queryByRole("option") === null).toBe(true);
	});

	test("a null for everything shows the empty state", () => {
		const { screen, input } = openPalette({ rank: () => null });
		fireEvent.input(input, { target: { value: "bo" } });
		expect(screen.getByText("No matches")).toBeDefined();
		expect(screen.queryByRole("option") === null).toBe(true);
		expect(input.getAttribute("aria-activedescendant")).toBeNull();
	});

	test("a non-finite score (NaN) hides the command instead of sorting first", () => {
		const { screen, input, base, baseId } = openPalette({
			commands: rankedCommands,
			rank: (query, command) => (command.id === "bookmarks" ? Number.NaN : mockupRank(query, command)),
		});
		fireEvent.input(input, { target: { value: "bo" } });
		// Bookmarks is dropped, not sorted first: Items (0) before Actions (1) before Go to (2).
		expect(screen.queryByRole("option", { name: /Bookmarks/ }) === null).toBe(true);
		expect(groupLabels(base)).toEqual(["Items", "Actions", "Go to"]);
		expect(optionIds(base)).toEqual(["boston", "toggle-bold", "copy", "inbox"].map((id) => `${baseId}-${id}`));
	});

	test("Escape closes the palette exactly once — Modal owns it", () => {
		const { screen, events, input } = openPalette();
		fireEvent.keyDown(input, { key: "Escape" });
		expect(events).toEqual(["close"]);
		expect(screen.queryByRole("dialog") === null).toBe(true);
	});

	test("reopening resets the query and the highlight", () => {
		const { screen, input } = openPalette();
		const toggle = screen.getByRole("button", { name: "toggle" });
		fireEvent.input(input, { target: { value: "mark" } });
		fireEvent.click(toggle);
		expect(screen.queryByRole("combobox") === null).toBe(true);
		fireEvent.click(toggle);
		const reopened = screen.getByRole("combobox");
		expect(document.activeElement === reopened).toBe(true);
		expect(screen.getAllByRole("option").length).toBe(6);
		expect(reopened.getAttribute("aria-activedescendant")).toBe(
			screen.getByRole("option", { name: /Search items/ }).id,
		);
	});
});

const describedCommands = (): CommandPaletteCommand[] => [
	{ id: "all", label: "Show all unread", group: "Articles" },
	{
		id: "harbour edge",
		label: "Moving to the edge",
		group: "Articles",
		description: "Harbour Engineering",
		keywords: "cdn",
		shortcut: <Kbd>1</Kbd>,
	},
	{ id: "latency-edge", label: "Moving to the edge", group: "Articles", description: "The Latency Letter" },
	{ id: "blank", label: "Saved searches", group: "Articles", description: "" },
	{ id: "locked", label: "Pricing the queue", group: "Articles", description: "Subscribers only", disabled: true },
];

/** The text of every element an IDREF attribute points at, or null without the attribute. */
const referenced = (row: Element, attribute: string): Array<string | null> | null =>
	row
		.getAttribute(attribute)
		?.split(" ")
		.map((id) => document.getElementById(id)?.textContent ?? null) ?? null;

const rowOf = (base: HTMLElement, base_id: string, id: string) => {
	const row = Array.from(base.querySelectorAll<HTMLElement>('[role="option"]')).find(
		(el) => el.id === `${base_id}-${id}`,
	);
	expect(row === undefined).toBe(false);
	return row ?? document.createElement("div");
};

describe("CommandPalette descriptions", () => {
	const openDescribed = (overrides: PaletteOverrides = {}) =>
		openPalette({ commands: describedCommands, ...overrides });

	test("a described row is named by its label alone and described by its description", () => {
		const { screen, base, baseId } = openDescribed();
		const row = rowOf(base, baseId, "harbour edge");
		expect(referenced(row, "aria-labelledby")).toEqual(["Moving to the edge"]);
		// The shortcut follows the description, so it is still announced.
		expect(referenced(row, "aria-describedby")).toEqual(["Harbour Engineering", "1"]);
		expect(referenced(rowOf(base, baseId, "latency-edge"), "aria-describedby")).toEqual(["The Latency Letter"]);
		expect(screen.getAllByRole("option", { name: "Moving to the edge" }).length).toBe(2);
		expect(row.querySelector(".command-palette-text > .command-palette-label + .command-palette-description")).not.toBe(
			null,
		);
		expect(row.querySelector(":scope > .command-palette-text + .command-palette-hint")?.textContent).toBe("1");
	});

	test("rows without a description, or with an empty one, keep the plain markup in a mixed group", () => {
		const { base, baseId } = openDescribed();
		for (const [id, label] of [
			["all", "Show all unread"],
			["blank", "Saved searches"],
		] as const) {
			const row = rowOf(base, baseId, id);
			expect(row.children.length).toBe(0);
			expect(row.textContent).toBe(label);
			expect(row.hasAttribute("aria-labelledby")).toBe(false);
			expect(row.hasAttribute("aria-describedby")).toBe(false);
		}
		expect(base.querySelectorAll('[role="group"] > [role="option"]').length).toBe(5);
	});

	test("label and description ids are unique across palettes", () => {
		const rendered = render(() => (
			<>
				<CommandPalette open onClose={() => undefined} onRun={() => undefined} commands={describedCommands()} />
				<CommandPalette open onClose={() => undefined} onRun={() => undefined} commands={describedCommands()} />
			</>
		));
		const ids = Array.from(rendered.baseElement.querySelectorAll("[id]"), (el) => el.id);
		expect(rendered.baseElement.querySelectorAll(".command-palette-description").length).toBe(6);
		expect(new Set(ids).size).toBe(ids.length);
	});

	test("the default rank matches the description", () => {
		const { base, input, baseId } = openDescribed();
		fireEvent.input(input, { target: { value: "latency LETTER" } });
		expect(optionIds(base)).toEqual([`${baseId}-latency-edge`]);
	});

	test("a query matches across label and keywords, but never across into the description", () => {
		const { base, input, baseId } = openDescribed();
		fireEvent.input(input, { target: { value: "edge cdn" } });
		expect(optionIds(base)).toEqual([`${baseId}-harbour edge`]);
		for (const query of ["cdn harbour", "cdnharbour", "edge the latency", "edge  the latency"]) {
			fireEvent.input(input, { target: { value: query } });
			expect(optionIds(base)).toEqual([]);
		}
	});

	test("a custom rank ignores the description", () => {
		const { base, input } = openDescribed({
			rank: (query, command) => (command.label.toLowerCase().includes(query.toLowerCase()) ? 0 : null),
		});
		fireEvent.input(input, { target: { value: "latency" } });
		expect(optionIds(base)).toEqual([]);
	});

	test("a disabled described row is marked, skipped and inert on both lines", () => {
		const { base, baseId, events, input } = openDescribed();
		const row = rowOf(base, baseId, "locked");
		expect(row.getAttribute("aria-disabled")).toBe("true");
		fireEvent.keyDown(input, { key: "ArrowUp" });
		expect(input.getAttribute("aria-activedescendant")).toBe(`${baseId}-blank`);
		for (const line of Array.from(row.querySelectorAll(".command-palette-text > span"))) {
			fireEvent.pointerMove(line);
			fireEvent.click(line, { detail: 1 });
		}
		expect(events).toEqual([]);
		expect(input.getAttribute("aria-activedescendant")).toBe(`${baseId}-blank`);
	});

	test("the pointer on the description highlights and runs the row", () => {
		const { base, baseId, events, input } = openDescribed();
		const line = rowOf(base, baseId, "latency-edge").querySelector(".command-palette-description");
		fireEvent.pointerMove(line ?? base);
		expect(input.getAttribute("aria-activedescendant")).toBe(`${baseId}-latency-edge`);
		fireEvent.click(line ?? base, { detail: 1 });
		expect(events).toEqual(["run:latency-edge", "close"]);
	});

	test("refiltering keeps a described row's node and ids", () => {
		const { base, baseId, input } = openDescribed();
		const before = rowOf(base, baseId, "harbour edge");
		const labelId = before.getAttribute("aria-labelledby");
		fireEvent.input(input, { target: { value: "harbour" } });
		fireEvent.input(input, { target: { value: "" } });
		const after = rowOf(base, baseId, "harbour edge");
		expect(after === before).toBe(true);
		expect(after.getAttribute("aria-labelledby")).toBe(labelId);
	});
});

const LIST_TOP = 50;
const HEADER_HEIGHT = 20;
const ROW_HEIGHT = 40;

/**
 * happy-dom has no layout: stacks headers and rows at fixed heights inside a list of
 * the given height, with rects that follow the list's scrollTop.
 */
const stubLayout = (base: HTMLElement, height: number): HTMLElement => {
	const list = base.querySelector<HTMLElement>(".command-palette-list") ?? base;
	Object.defineProperty(list, "clientHeight", { configurable: true, value: height });
	list.getBoundingClientRect = () => new DOMRect(0, LIST_TOP, 200, height);
	const place = (el: HTMLElement, offset: number, size: number) => {
		el.getBoundingClientRect = () => new DOMRect(0, LIST_TOP + offset - list.scrollTop, 200, size);
	};
	let offset = 0;
	for (const el of list.querySelectorAll<HTMLElement>('.command-palette-group-label, [role="option"]')) {
		const header = el.classList.contains("command-palette-group-label");
		if (header && el.parentElement !== null) place(el.parentElement, offset, HEADER_HEIGHT);
		const size = header ? HEADER_HEIGHT : ROW_HEIGHT;
		place(el, offset, size);
		offset += size;
	}
	return list;
};

// h 0, a0 20 (disabled), a1 60, a2 100, a3 140, h 180, b1 200, b2 240–280.
const longCommands = (): CommandPaletteCommand[] => [
	{ id: "a0", label: "Alpha zero", group: "Alpha", disabled: true },
	{ id: "a1", label: "Alpha one", group: "Alpha" },
	{ id: "a2", label: "Alpha two", group: "Alpha" },
	{ id: "a3", label: "Alpha three", group: "Alpha" },
	{ id: "b1", label: "Beta one", group: "Beta" },
	{ id: "b2", label: "Beta two", group: "Beta" },
];

describe("CommandPalette keeps the highlighted row in view", () => {
	const openLong = (height: number, overrides: PaletteOverrides = {}) => {
		const opened = openPalette({ commands: longCommands, ...overrides });
		const list = stubLayout(opened.base, height);
		const press = (key: "ArrowDown" | "ArrowUp") => {
			fireEvent.keyDown(opened.input, { key });
			return list.scrollTop;
		};
		return { ...opened, list, press };
	};

	test("ArrowDown scrolls only as far as needed, and wraps back to the group header", () => {
		const { press } = openLong(100);
		expect([1, 2, 3, 4].map(() => press("ArrowDown"))).toEqual([40, 80, 140, 180]);
		// Wraps to a1: the header and the disabled row above it come back too.
		expect(press("ArrowDown")).toBe(0);
	});

	test("ArrowUp wraps to the last row and scrolls back up to the header", () => {
		const { press } = openLong(100);
		expect([1, 2, 3, 4, 5].map(() => press("ArrowUp"))).toEqual([180, 180, 140, 100, 0]);
	});

	test("a list too short for everything above the first enabled row shows the row itself", () => {
		const { list, press } = openLong(70);
		list.scrollTop = 210;
		press("ArrowUp");
		press("ArrowDown");
		list.scrollTop = 210;
		press("ArrowDown");
		press("ArrowUp");
		press("ArrowUp");
		press("ArrowDown");
		expect(list.scrollTop).toBe(60);
	});

	test("when the head of the list is too tall, the first enabled row keeps its own group header", () => {
		// h 0, x1 20, x2 60 (both disabled), h 100, y1 120, y2 160–200.
		const { list, press } = openLong(100, {
			commands: () => [
				{ id: "x1", label: "Ex one", group: "Ex", disabled: true },
				{ id: "x2", label: "Ex two", group: "Ex", disabled: true },
				{ id: "y1", label: "Why one", group: "Why" },
				{ id: "y2", label: "Why two", group: "Why" },
			],
		});
		press("ArrowDown");
		list.scrollTop = 150;
		expect(press("ArrowDown")).toBe(100);
	});

	test("pointer highlighting never scrolls", () => {
		const { screen, list, input, baseId } = openLong(100);
		fireEvent.pointerMove(screen.getByRole("option", { name: "Beta two" }));
		expect(input.getAttribute("aria-activedescendant")).toBe(`${baseId}-b2`);
		expect(list.scrollTop).toBe(0);
		list.scrollTop = 150;
		fireEvent.pointerMove(screen.getByRole("option", { name: "Alpha one" }));
		expect(list.scrollTop).toBe(150);
	});

	// A new array already sent the highlight to the first row in 1.4.0; the list now follows.
	test("new commands while open move the list with the highlight", () => {
		const [listed, setListed] = createSignal(longCommands(), { ownedWrite: true });
		const screen = render(() => (
			<CommandPalette open onClose={() => undefined} onRun={() => undefined} commands={listed()} />
		));
		const input = screen.baseElement.querySelector<HTMLInputElement>(".command-palette-input") ?? screen.baseElement;
		const list = stubLayout(screen.baseElement, 100);
		fireEvent.keyDown(input, { key: "ArrowUp" });
		expect(list.scrollTop).toBe(180);
		const first = input.getAttribute("aria-activedescendant")?.replace(/b2$/, "a1") ?? null;
		setListed([...listed()]);
		flush();
		expect(input.getAttribute("aria-activedescendant")).toBe(first);
		expect(list.scrollTop).toBe(0);
	});

	test("a changed query starts the list at the top", () => {
		const { list, input, press } = openLong(100);
		press("ArrowUp");
		expect(list.scrollTop).toBe(180);
		fireEvent.input(input, { target: { value: "a" } });
		expect(list.scrollTop).toBe(0);
	});
});

describe("CommandPalette ranking (mockup #34, query 'bo')", () => {
	const openRanked = (overrides: PaletteOverrides = {}) =>
		openPalette({ commands: rankedCommands, rank: mockupRank, ...overrides });

	test('order "group": buckets by best score, highlight on the best match', () => {
		const { base, input, baseId } = openRanked({ order: "group" });
		fireEvent.input(input, { target: { value: "bo" } });
		// Go to (best 0) and Items (best 0) tie ahead of Actions (best 1); rows
		// sort by score within the bucket.
		expect(groupLabels(base)).toEqual(["Go to", "Items", "Actions"]);
		expect(optionIds(base)).toEqual(
			["bookmarks", "inbox", "boston", "toggle-bold", "copy"].map((id) => `${baseId}-${id}`),
		);
		expect(input.getAttribute("aria-activedescendant")).toBe(`${baseId}-bookmarks`);
	});

	test('order "ranked": one flat score-ordered list, a header per run', () => {
		const { base, input, baseId } = openRanked({ order: "ranked" });
		fireEvent.input(input, { target: { value: "bo" } });
		expect(groupLabels(base)).toEqual(["Go to", "Items", "Actions", "Go to", "Actions"]);
		expect(optionIds(base)).toEqual(
			["bookmarks", "boston", "toggle-bold", "inbox", "copy"].map((id) => `${baseId}-${id}`),
		);
		expect(input.getAttribute("aria-activedescendant")).toBe(`${baseId}-bookmarks`);
		const firstRun = base.querySelector<HTMLElement>('[role="group"]');
		expect(firstRun?.getAttribute("aria-labelledby")).toBe(firstRun?.querySelector(".group-label")?.id);
	});

	test('order "ranked": run ids are unique and derived from the base id', () => {
		const { base, input, baseId } = openRanked({ order: "ranked" });
		fireEvent.input(input, { target: { value: "bo" } });
		// [Go to, Items, Actions, Go to, Actions]: five single-command runs.
		const ids = Array.from(base.querySelectorAll<HTMLElement>(".command-palette-group-label")).map((el) => el.id);
		expect(ids).toHaveLength(5);
		expect(new Set(ids).size).toBe(5);
		for (const id of ids) expect(id.startsWith(`${baseId}-run-`)).toBe(true);
	});

	test('ArrowDown follows the rendered order and wraps (order "group")', () => {
		const { input, baseId } = openRanked({ order: "group" });
		fireEvent.input(input, { target: { value: "bo" } });
		const descendant = () => input.getAttribute("aria-activedescendant");
		expect(descendant()).toBe(`${baseId}-bookmarks`);
		for (let i = 0; i < 4; i += 1) fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(descendant()).toBe(`${baseId}-copy`);
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(descendant()).toBe(`${baseId}-bookmarks`);
	});

	test('ArrowDown follows the rendered order and wraps (order "ranked")', () => {
		const { input, baseId } = openRanked({ order: "ranked" });
		fireEvent.input(input, { target: { value: "bo" } });
		const descendant = () => input.getAttribute("aria-activedescendant");
		expect(descendant()).toBe(`${baseId}-bookmarks`);
		for (let i = 0; i < 4; i += 1) fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(descendant()).toBe(`${baseId}-copy`);
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(descendant()).toBe(`${baseId}-bookmarks`);
	});

	test('ArrowDown skips disabled rows in rendered order (order "ranked")', () => {
		const { input, baseId } = openRanked({
			order: "ranked",
			commands: () => [...rankedCommands(), { id: "boulder", label: "Boulder dash", group: "Items", disabled: true }],
		});
		fireEvent.input(input, { target: { value: "bo" } });
		const descendant = () => input.getAttribute("aria-activedescendant");
		// Rendered: bookmarks, boston, boulder (disabled), toggle-bold, inbox, copy.
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(descendant()).toBe(`${baseId}-boston`);
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(descendant()).toBe(`${baseId}-toggle-bold`);
	});

	test("a null score hides a command", () => {
		const { screen, base, input, baseId } = openRanked({
			rank: (query, command) => (command.id === "toggle-bold" ? null : mockupRank(query, command)),
		});
		fireEvent.input(input, { target: { value: "bo" } });
		expect(screen.queryByRole("option", { name: /Toggle bold/ }) === null).toBe(true);
		expect(screen.getAllByRole("option").length).toBe(4);
		// Actions now holds only Copy (best 3), so it buckets last.
		expect(groupLabels(base)).toEqual(["Go to", "Items", "Actions"]);
		expect(input.getAttribute("aria-activedescendant")).toBe(`${baseId}-bookmarks`);
	});
});

// The 1.4.2 markup of an open palette, with today's Lucide icons, with the generated id base written as "ID".
const footerKey = (label: string, paths: string) =>
	[
		'<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" ',
		`stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${label}" class="icon">${paths}</svg>`,
	].join("");

const MARKUP_1_4_2 = [
	'<div class="overlay" role="presentation" data-placement="center">',
	'<dialog class="modal command-palette" open="" aria-modal="true" aria-label="Command palette" tabindex="-1">',
	'<div class="command-palette-search">',
	'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" ',
	'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="icon">',
	'<path d="m21 21-4.34-4.34"></path><circle cx="11" cy="11" r="8"></circle></svg>',
	'<input type="text" class="command-palette-input" role="combobox" aria-expanded="true" aria-autocomplete="list" ',
	'aria-controls="ID-list" aria-activedescendant="ID-a" placeholder="Type a command…"></div>',
	'<div class="command-palette-list" role="listbox" id="ID-list" aria-label="Command palette">',
	'<div role="option" class="command-palette-option" id="ID-a" aria-selected="true">Alpha<!----><!----></div>',
	'<div role="group" aria-labelledby="ID-group-0">',
	'<div class="group-label command-palette-group-label" role="presentation" id="ID-group-0">G</div>',
	'<div role="option" class="command-palette-option" id="ID-b" aria-selected="false">Beta<!----><!----></div>',
	"</div></div>",
	`<div class="command-palette-footer"><span><kbd class="kbd">${footerKey("Up", '<path d="m5 12 7-7 7 7"></path><path d="M12 19V5"></path>')}</kbd><!---->`,
	`<kbd class="kbd">${footerKey("Down", '<path d="M12 5v14"></path><path d="m19 12-7 7-7-7"></path>')}</kbd> navigate</span>`,
	`<span><kbd class="kbd">${footerKey("Enter", '<path d="M20 4v7a4 4 0 0 1-4 4H4"></path><path d="m9 10-5 5 5 5"></path>')}</kbd> run</span>`,
	'<span><kbd class="kbd">esc</kbd> close</span></div>',
	"</dialog></div>",
].join("");

const searchRow = (query: string) => ({ id: "docs-search", label: `Search the docs for “${query}”` });

type QueryOptions = {
	command?: CommandPaletteQueryAction["command"];
	order?: CommandPaletteOrder;
};

const plainCommands: CommandPaletteCommand[] = [
	{ id: "a", label: "Alpha" },
	{ id: "b", label: "Beta", group: "G" },
];

/** Opened from a focused button; records each handler with what the page looked like at that moment. */
const openQuery = (options: QueryOptions = {}) => {
	const events: string[] = [];
	const ranked: string[] = [];
	const atRun: Array<{ dialog: boolean; focus: string | null | undefined }> = [];
	const rendered = render(() => {
		const [open, setOpen] = createSignal(false);
		return (
			<>
				<button type="button" onClick={() => setOpen(true)}>
					opener
				</button>
				<CommandPalette
					open={open()}
					onClose={() => {
						events.push("close");
						setOpen(false);
					}}
					onRun={(command) => {
						events.push(`run:${command.id}`);
					}}
					commands={plainCommands}
					order={options.order}
					rank={(query, command) => {
						ranked.push(command.id);
						return command.label.toLowerCase().includes(query.toLowerCase()) ? 0 : null;
					}}
					queryAction={{
						command: options.command ?? searchRow,
						onRun: (query) => {
							events.push(`query:${query}`);
							atRun.push({
								dialog: document.querySelector("dialog") !== null,
								focus: document.activeElement?.textContent,
							});
						},
					}}
				/>
			</>
		);
	});
	const screen = within(rendered.baseElement);
	const opener = screen.getByRole("button", { name: "opener" });
	opener.focus();
	fireEvent.click(opener);
	const input = screen.getByRole("combobox");
	const baseId = screen.getByRole("listbox").id.replace(/-list$/, "");
	const type = (value: string) => fireEvent.input(input, { target: { value } });
	const press = (key: "ArrowDown" | "ArrowUp" | "Enter") => fireEvent.keyDown(input, { key });
	const current = () => input.getAttribute("aria-activedescendant")?.slice(baseId.length + 1) ?? null;
	const rows = () => optionIds(rendered.baseElement).map((id) => id.slice(baseId.length + 1));
	const row = () => rowOf(rendered.baseElement, baseId, "docs-search");
	return { screen, base: rendered.baseElement, events, ranked, atRun, input, type, press, current, rows, row };
};

describe("CommandPalette queryAction", () => {
	test("without queryAction the open palette's markup is that of 1.4.2", () => {
		const rendered = render(() => (
			<CommandPalette open onClose={() => undefined} onRun={() => undefined} commands={plainCommands} />
		));
		const markup = rendered.baseElement.querySelector(".overlay")?.outerHTML ?? "";
		const base = rendered.baseElement.querySelector('[role="listbox"]')?.id.replace(/-list$/, "") ?? "";
		expect(markup.replaceAll(base, "ID")).toBe(MARKUP_1_4_2);
	});

	test("an empty query has the row last, with the first command still highlighted", () => {
		const { rows, current, row } = openQuery();
		expect(rows()).toEqual(["a", "b", "docs-search"]);
		expect(current()).toBe("a");
		expect(row().textContent).toBe("Search the docs for “”");
		expect(row().closest('[role="group"]') === null).toBe(true);
	});

	test('order "group": results keep their order and highlight', () => {
		const { rows, current, type } = openQuery({ order: "group" });
		type("bet");
		expect(rows()).toEqual(["b", "docs-search"]);
		expect(current()).toBe("b");
		type("a");
		expect(rows()).toEqual(["a", "b", "docs-search"]);
		expect(current()).toBe("a");
	});

	test('order "ranked": results keep their order and highlight', () => {
		const { rows, current, type } = openQuery({ order: "ranked" });
		type("bet");
		expect(rows()).toEqual(["b", "docs-search"]);
		expect(current()).toBe("b");
		type("a");
		expect(rows()).toEqual(["a", "b", "docs-search"]);
		expect(current()).toBe("a");
	});

	test("rank never receives the row", () => {
		const { ranked, type } = openQuery();
		type("alp");
		expect([...new Set(ranked)].toSorted()).toEqual(["a", "b"]);
	});

	test("a whitespace-only query is passed on as typed", () => {
		const { type, press, rows, events, screen } = openQuery();
		type("   ");
		expect(rows()).toEqual(["docs-search"]);
		expect(screen.getByText("No matches")).toBeDefined();
		press("Enter");
		expect(events).toEqual(["close", "query:   "]);
	});

	test("with no matches the row is highlighted under the empty state and Enter runs it", () => {
		const { type, press, current, events, screen } = openQuery();
		type("  Zed  ");
		expect(screen.getByText("No matches")).toBeDefined();
		expect(current()).toBe("docs-search");
		press("Enter");
		expect(events).toEqual(["close", "query:  Zed  "]);
	});

	test("the palette is gone and focus is back on the opener before onRun is called", () => {
		const { type, press, atRun } = openQuery();
		type("zed");
		press("Enter");
		expect(atRun).toEqual([{ dialog: false, focus: "opener" }]);
	});

	test.each([
		["the query row", "zed"],
		["an ordinary command", ""],
	])("Enter on %s is consumed, so it cannot also press the refocused opener", (_, typed) => {
		const { type, input } = openQuery();
		type(typed);
		const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
		input.dispatchEvent(event);
		flush();
		expect(event.defaultPrevented).toBe(true);
	});

	test("a command still runs before the close and never reaches queryAction", () => {
		const { press, events } = openQuery();
		press("Enter");
		expect(events).toEqual(["run:a", "close"]);
	});

	test("the arrow keys wrap through the row in both directions", () => {
		const { press, current } = openQuery();
		press("ArrowUp");
		expect(current()).toBe("docs-search");
		press("ArrowDown");
		expect(current()).toBe("a");
		press("ArrowDown");
		press("ArrowDown");
		expect(current()).toBe("docs-search");
	});

	test("the row on its own stays highlighted through the arrow keys", () => {
		const { type, press, current } = openQuery();
		type("zed");
		press("ArrowDown");
		press("ArrowUp");
		expect(current()).toBe("docs-search");
	});

	test("the pointer highlights the row and a click runs it", () => {
		const { type, current, row, events, atRun } = openQuery();
		type("a");
		fireEvent.pointerMove(row());
		expect(current()).toBe("docs-search");
		fireEvent.click(row(), { detail: 1 });
		expect(events).toEqual(["close", "query:a"]);
		expect(atRun).toEqual([{ dialog: false, focus: "opener" }]);
	});

	test("a query that changes while the row is highlighted", () => {
		const { type, press, current, row, events } = openQuery();
		press("ArrowUp");
		type("al");
		// With results, a new query goes back to the first of them.
		expect(current()).toBe("a");
		type("zed");
		expect(current()).toBe("docs-search");
		type("zedd");
		expect(current()).toBe("docs-search");
		expect(row().getAttribute("aria-selected")).toBe("true");
		expect(row().textContent).toBe("Search the docs for “zedd”");
		press("Enter");
		expect(events).toEqual(["close", "query:zedd"]);
	});

	test("a very long query is carried whole", () => {
		const long = "x".repeat(5000);
		const { type, press, row, events } = openQuery();
		type(long);
		expect(row().textContent === `Search the docs for “${long}”`).toBe(true);
		press("Enter");
		expect(events.at(-1) === `query:${long}`).toBe(true);
	});

	test("null means no row for that query", () => {
		const { type, press, rows, current, events } = openQuery({
			command: (query) => (query.trim() === "" ? null : searchRow(query)),
		});
		expect(rows()).toEqual(["a", "b"]);
		type("   ");
		expect(rows()).toEqual([]);
		expect(current()).toBeNull();
		press("Enter");
		expect(events).toEqual([]);
		type("zed");
		expect(rows()).toEqual(["docs-search"]);
		type("");
		expect(rows()).toEqual(["a", "b"]);
	});

	test("a disabled row is shown, skipped and inert", () => {
		const { type, press, current, row, events } = openQuery({
			command: (query) => ({ ...searchRow(query), disabled: true }),
		});
		press("ArrowUp");
		expect(current()).toBe("b");
		type("zed");
		expect(row().getAttribute("aria-disabled")).toBe("true");
		expect(current()).toBeNull();
		press("Enter");
		fireEvent.click(row(), { detail: 1 });
		expect(events).toEqual([]);
	});

	test("the row takes a description and a shortcut", () => {
		const { row } = openQuery({
			command: (query) => ({ ...searchRow(query), description: "Full text", shortcut: <Kbd>S</Kbd> }),
		});
		expect(referenced(row(), "aria-labelledby")).toEqual(["Search the docs for “”"]);
		expect(referenced(row(), "aria-describedby")).toEqual(["Full text", "S"]);
	});

	test("command is not called while the palette is closed", () => {
		const asked: string[] = [];
		render(() => (
			<CommandPalette
				open={false}
				onClose={() => undefined}
				onRun={() => undefined}
				commands={[]}
				queryAction={{
					command: (query) => {
						asked.push(query);
						return searchRow(query);
					},
					onRun: () => undefined,
				}}
			/>
		));
		expect(asked).toEqual([]);
	});

	test("arrowing to the row scrolls it into view", () => {
		const { base, press } = openQuery();
		const list = stubLayout(base, 60);
		press("ArrowUp");
		// a 0–40, header 40–60, b 60–100, the row 100–140.
		expect(list.scrollTop).toBe(80);
	});
});
