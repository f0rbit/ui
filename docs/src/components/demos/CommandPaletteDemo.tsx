import { createSignal, onSettled } from "solid-js";
import {
	Button,
	CommandPalette,
	SegmentedControl,
	Kbd,
	IconArrowBigUp,
	Input,
	Modal,
	ModalBody,
	type CommandPaletteCommand,
	type CommandPaletteOrder,
} from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

// A function, not a module constant: the Kbd JSX needs a render context (SSR throws at module scope).
const makeDemoCommands = (): CommandPaletteCommand[] => [
	{ id: "search", label: "Search items…", shortcut: <Kbd>/</Kbd> },
	{
		id: "mark-read",
		label: "Mark all read",
		group: "Feed",
		shortcut: (
			<>
				<Kbd>
					<IconArrowBigUp size="1em" label="Shift" />
				</Kbd>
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

export function CommandPaletteDemo() {
	const [open, setOpen] = createSignal(false);
	const [lastRun, setLastRun] = createSignal("");
	const demoCommands = makeDemoCommands();

	// The Cmd+K/Ctrl+K wiring belongs to the app, not the component.
	onSettled(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				setOpen((value) => !value);
			}
		};
		document.addEventListener("keydown", handleKeyDown);
		return () => {
			document.removeEventListener("keydown", handleKeyDown);
		};
	});

	const runCommand = (command: CommandPaletteCommand) => {
		setLastRun(command.label);
		setOpen(false);
	};

	return (
		<DemoContainer title="CommandPalette">
			<div id="command-palette-demo">
				<h4>command palette</h4>
				<p class="demo-hint">Last run: {lastRun() || "—"}</p>
				<div class="cluster">
					<Button variant="secondary" onClick={() => setOpen(true)}>
						open command palette
					</Button>
				</div>
				<CommandPalette open={open()} onClose={() => setOpen(false)} onRun={runCommand} commands={demoCommands} />
			</div>
		</DemoContainer>
	);
}

const makeSourceCommands = (): CommandPaletteCommand[] => [
	{ id: "unread", label: "Show all unread", shortcut: <Kbd>U</Kbd> },
	{
		id: "edge-harbour",
		label: "What we learned moving to the edge",
		group: "Articles",
		description: "Harbour Engineering",
		shortcut: <Kbd>1</Kbd>,
	},
	{
		id: "edge-latency",
		label: "What we learned moving to the edge",
		group: "Articles",
		description: "The Latency Letter",
		shortcut: <Kbd>2</Kbd>,
	},
	{ id: "oncall", label: "A quieter way to run on-call", group: "Articles", description: "Staging Notes" },
	{
		id: "queues",
		label: "Pricing a queue before you build it",
		group: "Articles",
		description: "The Latency Letter · subscribers only",
		disabled: true,
	},
	{ id: "mark-read", label: "Mark all articles as read", group: "Articles" },
];

export function CommandPaletteSourcesDemo() {
	const [open, setOpen] = createSignal(false);
	const [lastRun, setLastRun] = createSignal("");
	const sourceCommands = makeSourceCommands();

	const runCommand = (command: CommandPaletteCommand) => {
		setLastRun([command.label, command.description].filter(Boolean).join(" — "));
		setOpen(false);
	};

	return (
		<DemoContainer title="CommandPalette">
			<div id="command-palette-sources-demo">
				<h4>descriptions</h4>
				<p class="demo-hint">Last run: {lastRun() || "—"}</p>
				<div class="cluster">
					<Button variant="secondary" onClick={() => setOpen(true)}>
						open article search
					</Button>
				</div>
				<CommandPalette
					open={open()}
					onClose={() => setOpen(false)}
					onRun={runCommand}
					commands={sourceCommands}
					placeholder="Search articles…"
					label="Article search"
				/>
			</div>
		</DemoContainer>
	);
}

const pageCommands: CommandPaletteCommand[] = [
	{ id: "install", label: "Installation", group: "Pages" },
	{ id: "theming", label: "Theming", group: "Pages" },
];

const searchRow = (query: string) => ({
	id: "search-docs",
	label: query.trim() === "" ? "Search the docs" : `Search the docs for “${query}”`,
});

export function CommandPaletteQueryDemo() {
	const [open, setOpen] = createSignal(false);
	const [searched, setSearched] = createSignal<string | null>(null);
	const [lastRun, setLastRun] = createSignal("");

	const runCommand = (command: CommandPaletteCommand) => {
		setLastRun(command.label);
	};

	return (
		<DemoContainer title="CommandPalette">
			<div id="command-palette-query-demo">
				<h4>query action</h4>
				<p class="demo-hint">Last run: {lastRun() || "—"}</p>
				<div class="cluster">
					<Button variant="secondary" onClick={() => setOpen(true)}>
						open page jump
					</Button>
				</div>
				<CommandPalette
					open={open()}
					onClose={() => setOpen(false)}
					onRun={runCommand}
					commands={pageCommands}
					queryAction={{ command: searchRow, onRun: setSearched }}
					placeholder="Jump to a page…"
					label="Page jump"
				/>
				<Modal open={searched() !== null} onClose={() => setSearched(null)} aria-label="Search">
					<ModalBody>
						<Input aria-label="Search the docs" value={searched() ?? ""} autofocus />
					</ModalBody>
				</Modal>
			</div>
		</DemoContainer>
	);
}

const rankedCommands: CommandPaletteCommand[] = [
	{ id: "toggle-bold", label: "Toggle bold", group: "Actions" },
	{ id: "copy", label: "Copy to clipboard", group: "Actions" },
	{ id: "bookmarks", label: "Bookmarks", group: "Go to" },
	{ id: "inbox", label: "Inbox", group: "Go to" },
	{ id: "boston", label: "Boston recap", group: "Items" },
];

// The mockup's 0–3 rank: prefix 0, word-prefix 1, substring 2, subsequence 3.
// Substring is checked against the leading word only — that is what reproduces
// the mockup's published scores for "bo" (Inbox 2, Copy to clipboard 3), since
// "clipboard" also contains "bo" and a whole-label check would rank it 2.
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

const toOrder = (value: string): CommandPaletteOrder => (value === "ranked" ? "ranked" : "group");

export function CommandPaletteRankedDemo() {
	const [open, setOpen] = createSignal(false);
	const [order, setOrder] = createSignal<CommandPaletteOrder>("group");
	const [lastRun, setLastRun] = createSignal("");

	const runCommand = (command: CommandPaletteCommand) => {
		setLastRun(command.label);
		setOpen(false);
	};

	return (
		<DemoContainer title="CommandPalette">
			<div id="command-palette-ranked-demo">
				<h4>ranked palette</h4>
				<p class="demo-hint">Order: {order()} · Last run: {lastRun() || "—"}</p>
				<div class="cluster">
					<Button variant="secondary" onClick={() => setOpen(true)}>
						open ranked palette
					</Button>
					<SegmentedControl
						label="order"
						value={order()}
						onChange={(value) => {
							setOrder(toOrder(value));
						}}
						items={[{ value: "group" }, { value: "ranked" }]}
					/>
				</div>
				<CommandPalette
					open={open()}
					onClose={() => setOpen(false)}
					onRun={runCommand}
					commands={rankedCommands}
					rank={mockupRank}
					order={order()}
				/>
			</div>
		</DemoContainer>
	);
}
