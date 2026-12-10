import { createSignal, onCleanup, onMount } from "solid-js";
import { Button, CommandPalette, Kbd, type CommandPaletteCommand } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const demoCommands: CommandPaletteCommand[] = [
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

export function CommandPaletteDemo() {
	const [open, setOpen] = createSignal(false);
	const [lastRun, setLastRun] = createSignal("");

	// The ⌘K/Ctrl+K wiring belongs to the app, not the component.
	onMount(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				setOpen((value) => !value);
			}
		};
		document.addEventListener("keydown", handleKeyDown);
		onCleanup(() => {
			document.removeEventListener("keydown", handleKeyDown);
		});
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
