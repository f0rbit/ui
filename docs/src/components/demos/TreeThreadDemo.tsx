import { For, Show } from "solid-js";
import { Tree } from "@f0rbit/ui";
import type { TreeNode } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

type Comment = {
	paragraphs: string[];
	link?: { label: string; href: string };
};

const discussion: TreeNode<Comment>[] = [
	{
		id: "rollout",
		label: "maya · Tue 09:14",
		data: {
			paragraphs: [
				"Deploys go out all at once today, so a bad commit takes every tenant down with it. I want us to ship changes to a small slice first and widen the slice only when the metrics hold.",
				"The proposal is a two-stage rollout: 5% for an hour, then 100% if the error rate stays flat.",
			],
			link: { label: "rollout plan", href: "#" },
		},
		children: [
			{
				id: "stages",
				label: "tom · Tue 09:31",
				data: {
					paragraphs: [
						"Two stages is right for a first pass. Anything more and nobody remembers which stage they were watching when something regressed.",
					],
				},
				children: [
					{
						id: "metrics",
						label: "ana · Tue 09:40",
						data: {
							paragraphs: [
								"The gate has to be metric-driven, not time-driven — an hour of quiet at 5% says more than a calendar slot. The pipeline already records error rate per deploy, so we can reuse that series.",
							],
							link: { label: "metric gates", href: "#" },
						},
						children: [
							{
								id: "dashboards",
								label: "tom · Tue 09:44",
								data: {
									paragraphs: [
										"Agreed — and the dashboard should show which slice it is looking at, or the numbers read as noise.",
									],
								},
							},
						],
					},
					{
						id: "skip",
						label: "priya · Tue 10:02",
						data: {
							paragraphs: [
								"Low-risk changes (docs, tests) should skip the 5% stage and go straight out; the gate should be a property of the change, not of the pipeline.",
							],
						},
					},
				],
			},
			{
				id: "rollback",
				label: "sam · Tue 11:20",
				data: {
					paragraphs: [
						"What happens when the 5% slice regresses mid-hour? The rollback path matters more than the rollout path — flag it off and redeploy, with the slice pinned so the comparison stays honest.",
					],
				},
				children: [
					{
						id: "pinning",
						label: "maya · Tue 11:25",
						data: {
							paragraphs: ["Pinning by tenant id, yes. Re-balancing mid-incident would corrupt the comparison."],
						},
					},
					{
						id: "alerts",
						label: "ana · Tue 11:29",
						data: {
							paragraphs: ["The gate should page the deployer on automatic rollback, not just log it."],
						},
					},
				],
			},
		],
	},
];

/** The threaded-discussion demo: rich, tall rows with renderBody, 4 levels deep, continuous rails. */
export function TreeThreadDemo() {
	return (
		<DemoContainer title="Tree">
			<div class="demo-section" data-demo="thread">
				<h4>threaded discussion</h4>
				<p class="demo-hint">
					<code>renderBody</code> adds a block zone under each row's header; guides stay continuous
					through tall siblings and the collapse chevron stays on the header line.
				</p>
				<Tree
					nodes={discussion}
					// `rollback` stays collapsed so its body shows the hidden-replies note.
					defaultExpanded={["rollout", "stages", "metrics"]}
					renderBody={(node, _depth, state) => {
						const comment = node.data;
						return (
							<div class="tree-thread">
								<Show when={comment}>
									{(c) => (
										<>
											<For each={c().paragraphs}>{(paragraph) => <p>{paragraph}</p>}</For>
											<Show when={c().link}>
												{(link) => (
													<p>
														<a href={link().href}>{link().label}</a>
													</p>
												)}
											</Show>
										</>
									)}
								</Show>
								<Show when={!state.expanded && state.childCount > 0}>
									<p class="tree-thread-hidden">{state.childCount} replies hidden</p>
								</Show>
							</div>
						);
					}}
				/>
			</div>
		</DemoContainer>
	);
}

export default TreeThreadDemo;
