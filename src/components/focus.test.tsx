import { afterEach, describe, expect, test } from "bun:test";
import { flush } from "solid-js";
import type { JSX } from "@solidjs/web";
import { cleanup, fireEvent, render } from "../../test/solid";
import { Accordion, AccordionItem } from "./accordion";
import { Calendar } from "./calendar";
import { CalendarHeatmap } from "./calendar-heatmap";
import { DataTable } from "./data-table";
import { Dropdown, DropdownItem, DropdownMenu } from "./dropdown";
import { LogViewer } from "./log-viewer";
import { NavItem, NavList } from "./nav-list";
import { SegmentedControl } from "./segmented-control";
import { Tab, TabList, Tabs } from "./tabs";
import { Toolbar } from "./toolbar";
import { Tree } from "./tree";
import { Waterfall } from "./waterfall";

// WebKit shows no ring on a scripted focus after a prevented keydown unless it is asked for, and
// happy-dom has no :focus-visible, so the request itself is what can be asserted.
const native = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "focus");
const restore = () => {
	if (native) Object.defineProperty(HTMLElement.prototype, "focus", native);
};

afterEach(() => {
	cleanup();
	restore();
});

/** One entry per focus() call from here on: whether it asked for a visible ring. */
const recordFocus = (): boolean[] => {
	const asked: boolean[] = [];
	const recording = new Proxy(native?.value as HTMLElement["focus"], {
		apply(target, element: HTMLElement, args: [(FocusOptions & { focusVisible?: boolean })?]) {
			asked.push(args[0]?.focusVisible === true);
			Reflect.apply(target, element, args);
		},
	});
	Object.defineProperty(HTMLElement.prototype, "focus", { configurable: true, writable: true, value: recording });
	return asked;
};

type Move = { ui: () => JSX.Element; from: string; key: string };

const noop = () => undefined;

const spans = () => [
	{
		id: "root",
		label: "root",
		start: 0,
		duration: 10,
		children: [{ id: "child", label: "child", start: 1, duration: 2 }],
	},
];

const moves: Record<string, Move> = {
	Accordion: {
		ui: () => (
			<Accordion type="single">
				<AccordionItem value="a" trigger="a">
					a
				</AccordionItem>
				<AccordionItem value="b" trigger="b">
					b
				</AccordionItem>
			</Accordion>
		),
		from: ".collapsible-trigger",
		key: "ArrowDown",
	},
	Calendar: {
		ui: () => <Calendar value="2026-12-16" today="2026-12-14" />,
		from: ".calendar-day[data-roving]",
		key: "ArrowRight",
	},
	CalendarHeatmap: {
		ui: () => <CalendarHeatmap label="runs" start="2026-12-01" end="2026-12-31" values={{}} />,
		from: '[role="gridcell"][tabindex="0"]',
		key: "ArrowLeft",
	},
	DataTable: {
		ui: () => (
			<DataTable
				columns={[{ key: "name", header: "name" }]}
				rows={[{ name: "a" }, { name: "b" }]}
				rowKey={(row) => row.name}
				onRowClick={noop}
				virtual={{ height: 200, rowHeight: 36 }}
			/>
		),
		from: "tr[data-row-index]",
		key: "ArrowDown",
	},
	Dropdown: {
		ui: () => (
			<Dropdown trigger={(p) => <button {...p}>open</button>}>
				<DropdownMenu>
					<DropdownItem>one</DropdownItem>
					<DropdownItem>two</DropdownItem>
				</DropdownMenu>
			</Dropdown>
		),
		from: "button",
		key: "ArrowDown",
	},
	LogViewer: {
		ui: () => (
			<LogViewer
				lines={[
					{ id: "a", text: "a" },
					{ id: "b", text: "b" },
				]}
				label="log"
				height={100}
				selected={null}
			/>
		),
		from: '.log-viewer-select[tabindex="0"]',
		key: "ArrowUp",
	},
	NavList: {
		ui: () => (
			<NavList label="nav">
				<NavItem value="a">a</NavItem>
				<NavItem value="b">b</NavItem>
			</NavList>
		),
		from: "[data-nav-item]",
		key: "ArrowDown",
	},
	SegmentedControl: {
		ui: () => <SegmentedControl items={[{ value: "a" }, { value: "b" }]} value="a" onChange={noop} />,
		from: "[data-value]",
		key: "ArrowRight",
	},
	Tabs: {
		ui: () => (
			<Tabs defaultValue="a">
				<TabList>
					<Tab value="a">a</Tab>
					<Tab value="b">b</Tab>
				</TabList>
			</Tabs>
		),
		from: '[role="tab"]',
		key: "ArrowRight",
	},
	Toolbar: {
		ui: () => (
			<Toolbar label="tools">
				<button type="button">one</button>
				<button type="button">two</button>
			</Toolbar>
		),
		from: "button",
		key: "ArrowRight",
	},
	Tree: {
		ui: () => (
			<Tree
				nodes={[
					{ id: "a", label: "a" },
					{ id: "b", label: "b" },
				]}
			/>
		),
		from: '[role="treeitem"]',
		key: "ArrowDown",
	},
	Waterfall: { ui: () => <Waterfall spans={spans()} label="trace" />, from: "tr[data-waterfall-id]", key: "ArrowDown" },
};

const start = (container: HTMLElement, selector: string): HTMLElement => {
	const element = container.querySelector<HTMLElement>(selector) ?? container;
	element.focus();
	flush();
	return element;
};

describe("focus moved by a key asks for a visible ring", () => {
	test.each(Object.keys(moves))("%s", (name) => {
		const move = moves[name];
		const screen = render(move.ui);
		const from = start(screen.container, move.from);
		// A menu moves focus only once it is open.
		if (name === "Dropdown") fireEvent.click(from);
		const asked = recordFocus();
		fireEvent.keyDown(name === "Dropdown" ? (document.activeElement ?? from) : from, { key: move.key });
		expect(asked.at(0)).toBe(true);
	});

	test("a pointer toggle in Waterfall does not ask", () => {
		const screen = render(() => <Waterfall spans={spans()} label="trace" />);
		const asked = recordFocus();
		fireEvent.click(screen.container.querySelector(".waterfall-toggle") ?? screen.container);
		expect(asked).toEqual([false]);
	});
});
