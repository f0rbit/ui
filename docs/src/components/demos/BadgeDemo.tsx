import { For, createSignal } from "solid-js";
import { Badge, IconCheck, IconClose, IconInfo, IconTriangleAlert } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function BadgeDemo() {
	const [tags, setTags] = createSignal(["frontend", "billing", "urgent"]);
	return (
		<DemoContainer title="Badge">
			<div class="demo-section">
				<h4>variants</h4>
				<div class="cluster">
					<Badge>default</Badge>
					<Badge variant="success">success</Badge>
					<Badge variant="error">error</Badge>
					<Badge variant="warning">warning</Badge>
					<Badge variant="info">info</Badge>
					<Badge variant="accent">accent</Badge>
				</div>
			</div>

			<div class="demo-section">
				<h4>with icons</h4>
				<div class="cluster">
					<Badge variant="success">
						<IconCheck size="1em" /> completed
					</Badge>
					<Badge variant="error">
						<IconClose size="1em" /> failed
					</Badge>
					<Badge variant="warning">
						<IconTriangleAlert size="1em" /> warning
					</Badge>
					<Badge variant="info">
						<IconInfo size="1em" /> info
					</Badge>
				</div>
			</div>

			<div class="demo-section">
				<h4>dot</h4>
				<div class="cluster">
					<Badge dot variant="success">online</Badge>
					<Badge dot variant="warning">away</Badge>
					<Badge dot variant="error">offline</Badge>
				</div>
			</div>

			<div class="demo-section">
				<h4>size and shape</h4>
				<div class="cluster">
					<Badge size="sm">small</Badge>
					<Badge>medium</Badge>
					<Badge shape="square">chip</Badge>
					<Badge shape="square" size="sm" variant="info">
						v0.2.0
					</Badge>
				</div>
			</div>

			<div class="demo-section">
				<h4>plain counts</h4>
				<p class="demo-hint">The quiet count: no chrome, faint text, tones still colour the number.</p>
				<div class="stack stack-sm" style="max-width: 320px">
					<div class="row row-between" style={{ "align-items": "baseline" }}>
						<span>hacker news</span>
						<Badge shape="plain" size="sm">251</Badge>
					</div>
					<div class="row row-between" style={{ "align-items": "baseline" }}>
						<span>lobsters</span>
						<Badge shape="plain" size="sm">34</Badge>
					</div>
					<div class="row row-between" style={{ "align-items": "baseline" }}>
						<span>failing feeds</span>
						<Badge shape="plain" size="sm" variant="error">3</Badge>
					</div>
					<div class="row row-between" style={{ "align-items": "baseline" }}>
						<span>retrying</span>
						<Badge shape="plain" size="sm" variant="warning">1</Badge>
					</div>
				</div>
			</div>

			<div class="demo-section">
				<h4>count</h4>
				<p class="demo-hint">The one count look, shared with SegmentedControl and Fieldset.</p>
				<div class="cluster">
					<span>open runs</span>
					<Badge size="sm">3</Badge>
				</div>
			</div>

			<div id="badge-removable-demo">
				<div class="demo-section">
					<h4>removable</h4>
					<div class="cluster">
						<For each={tags()}>
							{(tag) => (
								<Badge removeLabel={`remove ${tag}`} onRemove={() => setTags((all) => all.filter((t) => t !== tag))}>
									{tag}
								</Badge>
							)}
						</For>
					</div>
				</div>
			</div>
		</DemoContainer>
	);
}
