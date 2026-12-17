import { createSignal, For } from "solid-js";
import { Splitter } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const runs = ["build #182 — success", "build #181 — success", "build #180 — failed", "build #179 — success"];

const logs = [
	"$ bun run build",
	"bundled src/index.tsx in 412ms",
	"warn: unused export `legacySplit`",
	"$ bun test",
	"19 pass, 0 fail",
];

const pane_style = {
	overflow: "auto",
	padding: "var(--space-ms)",
	"font-size": "var(--text-xs)",
	color: "var(--fg-muted)",
};

const frame_style = {
	border: "1px solid var(--border-card)",
	"border-radius": "var(--radius-lg)",
	overflow: "hidden",
};

export function SplitterDemo() {
	const [horizontal, setHorizontal] = createSignal(38);
	const [vertical, setVertical] = createSignal(45);
	const [clamped, setClamped] = createSignal(20);

	return (
		<DemoContainer title="Splitter">
			<div class="demo-section" id="splitter-horizontal-demo">
				<h4>horizontal — {Math.round(horizontal())}%</h4>
				<div style={{ ...frame_style, height: "160px" }}>
					<Splitter
						label="runs and logs"
						value={horizontal()}
						onChange={setHorizontal}
						start={
							<div style={pane_style}>
								<For each={runs}>{(run) => <div style={{ padding: "var(--space-2xs) 0" }}>{run}</div>}</For>
							</div>
						}
						end={
							<div style={{ ...pane_style, "font-family": "var(--font-mono)", color: "var(--fg-subtle)" }}>
								<For each={logs}>{(line) => <div style={{ padding: "var(--space-2xs) 0" }}>{line}</div>}</For>
							</div>
						}
					/>
				</div>
			</div>

			<div class="demo-section" id="splitter-vertical-demo">
				<h4>vertical</h4>
				<div style={{ ...frame_style, height: "240px" }}>
					<Splitter
						label="stacked panes"
						orientation="vertical"
						value={vertical()}
						onChange={setVertical}
						start={
							<div style={pane_style}>
								<For each={runs}>{(run) => <div style={{ padding: "var(--space-2xs) 0" }}>{run}</div>}</For>
							</div>
						}
						end={
							<div style={{ ...pane_style, "font-family": "var(--font-mono)", color: "var(--fg-subtle)" }}>
								<For each={logs}>{(line) => <div style={{ padding: "var(--space-2xs) 0" }}>{line}</div>}</For>
							</div>
						}
					/>
				</div>
			</div>

			<div class="demo-section" id="splitter-clamp-demo">
				<h4>clamped to 20–70%</h4>
				<div style={{ ...frame_style, height: "120px" }}>
					<Splitter
						label="clamped panes"
						min={20}
						max={70}
						value={clamped()}
						onChange={setClamped}
						start={<div style={pane_style}>min 20</div>}
						end={<div style={pane_style}>max 70</div>}
					/>
				</div>
			</div>
		</DemoContainer>
	);
}

export default SplitterDemo;
