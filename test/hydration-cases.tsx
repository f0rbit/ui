/**
 * Hydration cases (`test/hydration.ts`): each renders a component with JSX in every slot, so a
 * slot read twice would evaluate the caller's JSX twice and break hydration. A component that
 * takes a JSX slot belongs here.
 */
import { For, type JSX, Show } from "solid-js";
import {
	Badge,
	Banner,
	Button,
	DataTable,
	Empty,
	ErrorState,
	Fieldset,
	KeyValue,
	KeyValueRow,
	ListRow,
	PageHeader,
	ProgressRing,
	Section,
	SegmentedControl,
	Step,
	Stepper,
} from "../src/index";

const noop = () => undefined;
const rows = [
	{ chip: "deploy", title: "deploy", sha: "abc1234", detail: "staging", count: 3 },
	{ chip: "rollback", title: "rollback", sha: "", detail: "production", count: 0 },
];

export const cases: Record<string, () => JSX.Element> = {
	Banner: () => (
		<Banner
			tone="warning"
			title={<strong>CI never reported back</strong>}
			actions={
				<Button variant="primary" size="sm">
					retry
				</Button>
			}
		>
			<span>Check the workflow run.</span>
		</Banner>
	),
	"Banner (no slots)": () => <Banner tone="info" />,
	ListRow: () => (
		<ListRow
			leading={<span class="dot" />}
			title={<span>row</span>}
			subtitle={<em>sub</em>}
			trailing={<Badge>3</Badge>}
			href="/row"
		/>
	),
	"ListRow (button)": () => <ListRow leading={<i>x</i>} title={<span>row</span>} onClick={noop} />,
	"ListRow (in For, components + Show in slots)": () => (
		<For each={rows}>
			{(row) => (
				<ListRow
					leading={<Badge variant="success">{row.chip}</Badge>}
					title={
						<>
							{row.title}
							<Show when={row.sha}>{(sha) => <span class="mono"> {sha()}</span>}</Show>
						</>
					}
					subtitle={row.detail}
					trailing={
						<Show when={row.count} fallback={<span>none</span>}>
							{(count) => <span>×{count()}</span>}
						</Show>
					}
					onClick={noop}
				/>
			)}
		</For>
	),
	Section: () => (
		<Section
			title={<span>runs</span>}
			description={<em>recent</em>}
			actions={
				<Button variant="ghost" size="sm">
					all
				</Button>
			}
		>
			<Show when={true}>
				<DataTable columns={[{ key: "name", header: "name" }]} rows={[{ name: "row" }]} rowKey={(row) => row.name} />
			</Show>
		</Section>
	),
	"Section (empty)": () => (
		<Section title={<span>runs</span>} empty={<em>nothing yet</em>}>
			<Show when={false}>
				<span>hidden</span>
			</Show>
		</Section>
	),
	PageHeader: () => (
		<PageHeader
			breadcrumb={<a href="/">home</a>}
			title={<span>pipelines</span>}
			meta={<Badge>live</Badge>}
			description={<em>every run</em>}
			actions={<Button variant="primary">new</Button>}
		/>
	),
	Fieldset: () => (
		<Fieldset legend={<span>access</span>} description={<em>optional</em>} count={2}>
			<span>fields</span>
		</Fieldset>
	),
	ProgressRing: () => (
		<ProgressRing value={0.5} label="half" size={40}>
			<b>50%</b>
		</ProgressRing>
	),
	Empty: () => (
		<Empty icon={<i>∅</i>} title="nothing">
			<Button variant="primary">create</Button>
		</Empty>
	),
	ErrorState: () => (
		<ErrorState
			code={<span>error 404</span>}
			title="page not found"
			description={<em>It may have moved.</em>}
			actions={<Button variant="primary">go home</Button>}
		/>
	),
	Stepper: () => (
		<Stepper>
			<Step title="one" icon={<i>1</i>}>
				<span>body</span>
			</Step>
			<Step title="two" status="current" icon={<i>2</i>} />
		</Stepper>
	),
	// A slot passed to a branch that doesn't render must not be built: the server would spend a
	// hydration key on JSX the client never claims.
	"Step (completed, icon unused)": () => (
		<Stepper>
			<Step title="done" status="completed" icon={<Badge>1</Badge>} />
			<Step title="next" status="current" icon={<Badge>2</Badge>} />
		</Stepper>
	),
	"Section (body, empty unused)": () => (
		<Section title={<span>runs</span>} empty={<Badge>nothing yet</Badge>}>
			<span>row</span>
		</Section>
	),
	"Section (hidden when empty, slots unused)": () => (
		<div>
			<Section
				hideWhenEmpty
				title={<Badge>runs</Badge>}
				actions={
					<Button variant="ghost" size="sm">
						all
					</Button>
				}
				empty={<Badge>nothing</Badge>}
			/>
			<Badge>after</Badge>
		</div>
	),
	"PageHeader (centre actions)": () => (
		<PageHeader title="runs" actionsAlign="center" actions={<Button variant="primary">new</Button>} />
	),
	KeyValue: () => (
		<KeyValue>
			<KeyValueRow label={<span>status</span>} value={<b>ok</b>} />
		</KeyValue>
	),
	SegmentedControl: () => (
		<SegmentedControl
			label="view"
			value="a"
			items={[
				{ value: "a", label: <span>A</span>, href: "/a", attrs: { "data-testid": "seg-a" } },
				{ value: "b", label: <span>B</span>, href: "/b", count: 2 },
			]}
		/>
	),
};
