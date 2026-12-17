import { createSignal } from "solid-js";
import { Tree, buildTree, Button } from "@f0rbit/ui";
import type { TreeNode } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const fileSystem: TreeNode[] = [
	{
		id: "src",
		label: "src",
		children: [
			{
				id: "components",
				label: "components",
				children: [
					{ id: "button", label: "Button.tsx" },
					{ id: "input", label: "Input.tsx" },
					{ id: "modal", label: "Modal.tsx" },
				],
			},
			{
				id: "utils",
				label: "utils",
				children: [
					{ id: "helpers", label: "helpers.ts" },
					{ id: "types", label: "types.ts" },
				],
			},
			{ id: "index", label: "index.ts" },
		],
	},
	{
		id: "docs",
		label: "docs",
		children: [
			{ id: "readme", label: "README.md" },
			{ id: "api", label: "API.md" },
		],
	},
];

const flatItems = [
	{ id: "1", label: "animals", parentId: null },
	{ id: "2", label: "mammals", parentId: "1" },
	{ id: "3", label: "dog", parentId: "2" },
	{ id: "4", label: "cat", parentId: "2" },
	{ id: "5", label: "birds", parentId: "1" },
	{ id: "6", label: "eagle", parentId: "5" },
	{ id: "7", label: "plants", parentId: null },
	{ id: "8", label: "trees", parentId: "7" },
];

export function TreeDemo() {
	const [expanded, setExpanded] = createSignal<string[]>(["src", "components"]);

	return (
		<DemoContainer title="Tree">
			<div class="demo-section">
				<h4>basic tree</h4>
				<Tree nodes={fileSystem} defaultExpanded={["src"]} />
			</div>

			<div class="demo-section">
				<h4>controlled expansion</h4>
				<p class="demo-hint">Expanded: {expanded().join(", ") || "none"}</p>
				<Tree
					nodes={fileSystem}
					expanded={expanded()}
					onExpandedChange={setExpanded}
				/>
			</div>

			<div class="demo-section">
				<h4>with actions</h4>
				<Tree
					nodes={fileSystem}
					defaultExpanded={["src"]}
					renderActions={(node: TreeNode) => (
						<Button
							size="sm"
							variant="ghost"
							onClick={() => console.log("Selected:", node.label)}
						>
							select
						</Button>
					)}
				/>
			</div>

			<div class="demo-section">
				<h4>built from flat data</h4>
				<p class="demo-hint">Using buildTree() utility</p>
				<Tree nodes={buildTree(flatItems)} defaultExpanded />
			</div>

			<div class="demo-section" data-demo="long-rows">
				<h4>long rows truncate</h4>
				<p class="demo-hint">A plain label truncates; a renderNode row truncates what it marks <code>.truncate</code>.</p>
				<Tree
					nodes={[
						{
							id: "long",
							label: "packages/core/src/services/pipelines/__tests__/integration/external-deploy-dispatch.test.ts",
							children: [{ id: "long-child", label: "a very long nested row that has to give way on a phone" }],
						},
					]}
					defaultExpanded
					renderActions={() => (
						<Button size="sm" variant="ghost">
							open
						</Button>
					)}
				/>
				<Tree
					nodes={[{ id: "custom", label: "ship the long-running deploy and wait for the post-deploy smoke checks" }]}
					renderNode={(node: TreeNode) => <span class="truncate">{node.label}</span>}
				/>
			</div>

			<div class="demo-section">
				<h4>empty state</h4>
				<Tree nodes={[]} emptyMessage="no files found" />
			</div>
		</DemoContainer>
	);
}

export default TreeDemo;
