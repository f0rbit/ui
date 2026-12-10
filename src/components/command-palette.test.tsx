import { afterEach, describe, expect, test } from "bun:test";
import type { JSX } from "solid-js";
import { cleanup, fireEvent, render, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { CommandPalette, type CommandPaletteCommand } from "./command-palette";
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

type PaletteOverrides = {
	commands?: readonly CommandPaletteCommand[];
	filter?: (query: string, command: CommandPaletteCommand) => boolean;
	emptyState?: JSX.Element;
};

type HarnessProps = {
	commands: readonly CommandPaletteCommand[];
	filter?: (query: string, command: CommandPaletteCommand) => boolean;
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
				filter={props.filter}
				emptyState={props.emptyState}
			/>
		</>
	);
}

const openPalette = (overrides: PaletteOverrides = {}) => {
	const events: string[] = [];
	const rendered = render(() => {
		// Built inside the render root so the fixture's Kbd components get an owner.
		const fixture = overrides.commands ?? commands();
		return (
			<PaletteHarness commands={fixture} filter={overrides.filter} emptyState={overrides.emptyState} events={events} />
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
		expect(document.activeElement).toBe(input);
	});

	test("an empty query lists everything: ungrouped first, then groups by first appearance", () => {
		const { screen, base, baseId } = openPalette();
		expect(optionIds(base)).toEqual(commands().map((command) => `${baseId}-${command.id}`));
		const groupLabels = Array.from(base.querySelectorAll<HTMLElement>(".command-palette-group-label")).map(
			(el) => el.textContent,
		);
		expect(groupLabels).toEqual(["Feed", "Source", "View"]);
		const firstGroup = base.querySelector<HTMLElement>('[role="group"]');
		expect(firstGroup?.getAttribute("aria-labelledby")).toBe(firstGroup?.querySelector(".group-label")?.id);
		// Group titles are not options.
		expect(screen.queryByRole("option", { name: "Feed" })).toBeNull();
	});

	test("typing filters case-insensitively over label and keywords, and empty groups disappear", () => {
		const { screen, base, input } = openPalette();

		fireEvent.input(input, { target: { value: "MARK" } });
		expect(screen.getByRole("option", { name: /Mark all read/ })).toBeDefined();
		expect(screen.queryByRole("option", { name: /Refresh all sources/ })).toBeNull();
		expect(
			Array.from(base.querySelectorAll<HTMLElement>(".command-palette-group-label")).map((el) => el.textContent),
		).toEqual(["Feed"]);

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
		expect(screen.queryByRole("combobox")).toBeNull();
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
		expect(screen.queryByRole("option")).toBeNull();
		expect(input.getAttribute("aria-activedescendant")).toBeNull();
	});

	test("a custom emptyState is rendered instead of the default", () => {
		const { screen, input } = openPalette({ emptyState: <div>Nothing here</div> });
		fireEvent.input(input, { target: { value: "zzz" } });
		expect(screen.getByText("Nothing here")).toBeDefined();
		expect(screen.queryByText("No matches")).toBeNull();
	});

	test("a custom filter replaces the substring match", () => {
		const { screen, input } = openPalette({
			filter: (query, command) => query !== "" && command.id === query,
		});
		fireEvent.input(input, { target: { value: "mark-read" } });
		expect(screen.getAllByRole("option").length).toBe(1);
		expect(screen.getByRole("option", { name: /Mark all read/ })).toBeDefined();

		// The default substring match is gone: "Mark" matches no id.
		fireEvent.input(input, { target: { value: "Mark" } });
		expect(screen.queryByRole("option")).toBeNull();
	});

	test("Escape closes the palette exactly once — Modal owns it", () => {
		const { screen, events, input } = openPalette();
		fireEvent.keyDown(input, { key: "Escape" });
		expect(events).toEqual(["close"]);
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	test("reopening resets the query and the highlight", () => {
		const { screen, input } = openPalette();
		const toggle = screen.getByRole("button", { name: "toggle" });
		fireEvent.input(input, { target: { value: "mark" } });
		fireEvent.click(toggle);
		expect(screen.queryByRole("combobox")).toBeNull();
		fireEvent.click(toggle);
		const reopened = screen.getByRole("combobox");
		expect(document.activeElement).toBe(reopened);
		expect(screen.getAllByRole("option").length).toBe(6);
		expect(reopened.getAttribute("aria-activedescendant")).toBe(
			screen.getByRole("option", { name: /Search items/ }).id,
		);
	});
});
