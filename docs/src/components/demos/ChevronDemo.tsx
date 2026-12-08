import { createSignal } from "solid-js";
import { Chevron, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ChevronDemo() {
	const [expanded1, setExpanded1] = createSignal(false);
	const [expanded2, setExpanded2] = createSignal(false);

	return (
		<DemoContainer title="Chevron">
			<div class="demo-section">
				<h4>default (right-facing)</h4>
				<div class="cluster">
					<span class="row">
						<Chevron />
						collapsed
					</span>
					<span class="row">
						<Chevron expanded />
						expanded
					</span>
				</div>
			</div>

			<div class="demo-section">
				<h4>down-facing variant</h4>
				<div class="cluster">
					<span class="row">
						<Chevron facing="down" />
						collapsed
					</span>
					<span class="row">
						<Chevron facing="down" expanded />
						expanded
					</span>
				</div>
			</div>

			<div class="demo-section">
				<h4>interactive toggle</h4>
				<div class="cluster">
					<Button variant="ghost" onClick={() => setExpanded1(e => !e)}>
						<Chevron expanded={expanded1()} />
						<span style={{ "margin-left": "0.5rem" }}>click to toggle</span>
					</Button>
				</div>
				<div class="cluster">
					<Button variant="ghost" onClick={() => setExpanded2(e => !e)}>
						<span style={{ "margin-right": "0.5rem" }}>accordion header</span>
						<Chevron facing="down" expanded={expanded2()} />
					</Button>
				</div>
			</div>

			<div class="demo-section">
				<h4>sizes</h4>
				<div class="cluster">
					<Chevron size="0.75em" />
					<Chevron size="1em" />
					<Chevron size="1.5em" />
					<Chevron size="2em" />
				</div>
			</div>
		</DemoContainer>
	);
}
