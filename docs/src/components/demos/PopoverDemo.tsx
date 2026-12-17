import { Popover, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const paneStyle = {
	width: "240px",
	height: "200px",
	overflow: "auto",
	border: "1px solid var(--border)",
	"border-radius": "var(--radius-lg)",
	padding: "var(--space-sm)",
	background: "var(--bg-alt)",
} as const;

const transformedStyle = {
	"container-type": "inline-size",
	transform: "translateZ(0)",
	border: "1px dashed var(--border)",
	"border-radius": "var(--radius-lg)",
	padding: "var(--space-sm)",
} as const;

export function PopoverDemo() {
	return (
		<DemoContainer title="Popover">
			<div class="demo-section">
				<h4>basic</h4>
				<div class="cluster">
					<Popover label="run details" trigger={(trigger) => <Button variant="secondary" {...trigger}>details</Button>}>
						<div class="stack stack-sm">
							<strong>run_7f3a</strong>
							<span class="text-muted">Started 2 minutes ago by CI.</span>
						</div>
					</Popover>
					<Popover
						label="filters"
						placement="bottom-end"
						trigger={(trigger) => <Button variant="ghost" {...trigger}>filters</Button>}
					>
						<span class="text-muted">Filter controls go here.</span>
					</Popover>
				</div>
			</div>

			<div class="demo-section">
				<div id="popover-clip-demo">
					<h4>escapes a clipping scroll pane</h4>
					<p class="demo-hint">
						The pane is 240 × 200 with <code>overflow: auto</code>. The panel is wider than the pane and opens in the
						top layer, so the pane cannot clip it; <code>bottom-end</code> shifts left into the viewport gutter.
					</p>
					<div style={{ ...paneStyle }}>
						<Popover
							label="sync status"
							placement="bottom-end"
							style={{ width: "260px" }}
							trigger={(trigger) => <Button variant="ghost" size="sm" {...trigger}>status</Button>}
						>
							<span class="text-muted">Synced 2 minutes ago. 3 sources failed — retry from the sources list.</span>
						</Popover>
						<p style={{ "margin-top": "140px", height: "80px" }}>Filler so the pane overflows and scrolls.</p>
					</div>
				</div>
			</div>

			<div class="demo-section">
				<div id="popover-transform-demo">
					<h4>escapes a transformed / container-query ancestor</h4>
					<p class="demo-hint">
						<code>container-type: inline-size</code> and a transform would become the containing block for{" "}
						<code>position: fixed</code> and offset the panel; the top layer's containing block is always the viewport.
					</p>
					<div style={{ ...transformedStyle }}>
						<Popover
							label="filters"
							placement="bottom-end"
							style={{ width: "260px" }}
							trigger={(trigger) => <Button variant="secondary" size="sm" {...trigger}>filters</Button>}
						>
							<span class="text-muted">Filter controls go here.</span>
						</Popover>
					</div>
				</div>
			</div>
		</DemoContainer>
	);
}

export default PopoverDemo;
