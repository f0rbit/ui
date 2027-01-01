/**
 * Hydration cases (`test/hydration.ts`): each renders a component with JSX in every slot, so a
 * slot read twice would evaluate the caller's JSX twice and break hydration. A component that
 * takes a JSX slot belongs here.
 */
import { For, Show, type JSX } from "@solidjs/web";
import {
	Accordion,
	AccordionItem,
	AlertDialog,
	Badge,
	Banner,
	Button,
	Calendar,
	CalendarHeatmap,
	Collapsible,
	ContextMenu,
	DataTable,
	DatePicker,
	DiffView,
	Dropdown,
	DropdownItem,
	DropdownMenu,
	Empty,
	ErrorState,
	FileDrop,
	HoverCard,
	Checkbox,
	ChipInput,
	Combobox,
	Fieldset,
	IconBookmark,
	ImpactPreview,
	Input,
	JsonTree,
	Kbd,
	KeyValue,
	KeyValueRow,
	ListRow,
	LogViewer,
	MiniChart,
	NavGroup,
	NavItem,
	NavList,
	NumberInput,
	OverlapFinder,
	OtpInput,
	PageHeader,
	Popover,
	Progress,
	ProgressRing,
	RadioGroup,
	Section,
	SegmentedControl,
	Select,
	Separator,
	Slider,
	Splitter,
	Status,
	Step,
	Stepper,
	Tab,
	TabList,
	TabPanel,
	Tabs,
	Textarea,
	Timeline,
	Toggle,
	Toolbar,
	ToolbarSeparator,
	Tooltip,
	Tree,
	Waterfall,
	type WaterfallSpan,
	SettingTrace,
} from "../src/index";
import { haldenDuration, haldenLanes, haldenRange, haldenSlots } from "../docs/src/components/demos/overlap-fixture";

const noop = () => undefined;

/** Built per case (no module-scope JSX or shared nodes): a nested trace with one errored span. */
const waterfallSpans = (): WaterfallSpan[] => [
	{
		id: "root",
		label: "POST /runs",
		start: 0,
		duration: 920,
		children: [
			{ id: "grants", label: "grants.check", start: 12, duration: 64 },
			{
				id: "corpus",
				label: "corpus.upload",
				start: 80,
				duration: 310,
				children: [{ id: "r2", label: "r2.put", start: 96, duration: 140 }],
			},
			{ id: "vault", label: "vault.messages", start: 400, duration: 470, tone: "error" },
		],
	},
];
/**
 * The plain DataTable's server markup, pinned: with no new props nothing may change. The
 * hydration runner compiles with dev bookkeeping (`_hk` owner ids, comment anchors), which is
 * stripped here, so this equals 1.0.0's markup byte-for-byte.
 */
const EXPECTED_DATA_TABLE_SSR =
	'<div class="data-table"><table class="data-table-table"><thead><tr><th scope="col" class="data-table-align-left"><span>name</span></th></tr></thead><tbody><tr data-key="row"><td class="data-table-align-left" data-label="">row</td></tr></tbody></table></div>';
const normalizeSsr = (html: string) => html.replace(/ _hk="[^"]*"/g, "").replace(/<!--[^>]*-->/g, "");
// Counts loader runs across the async Combobox case: the loader must never run at first paint.
let async_loader_calls = 0;
const rows = [
	{ chip: "deploy", title: "deploy", sha: "abc1234", detail: "staging", count: 3 },
	{ chip: "rollback", title: "rollback", sha: "", detail: "production", count: 0 },
];

const letters = ["a", "b", "c"];

/** /stages' inline preview: the first entry fits the 60-char budget, the rest collapse to {…}. */
const EXPECTED_STAGES_PREVIEW = '[{name: "staging", traffic: 0, bake: "0m"}, {…}, {…}, {…}]';

/** The plan's run fixture: a staged pipeline rollout, as plain data (no module-scope JSX). */
const RUN = {
	id: "r_9f2c",
	package: "anthropic-search",
	stages: [
		{ name: "staging", traffic: 0, bake: "0m" },
		{ name: "onebox", traffic: 1, bake: "30m" },
		{ name: "wave1", traffic: 10, bake: "1h" },
		{ name: "full", traffic: 100, bake: "0m" },
	],
	attempt: 2,
	duration_ms: 142_000,
	cached: false,
	error: null,
};

const logLines = (count: number) =>
	Array.from({ length: count }, (_, i) => ({
		id: `l${String(i + 1)}`,
		text: `deploy step ${String(i + 1)} finished`,
		level: i % 5 === 4 ? ("error" as const) : ("info" as const),
		time: "12:00",
	}));

/** A unified patch with a fold-worthy unchanged run between the two change regions. */
const diffPatch = [
	"@@ -1,14 +1,14 @@",
	...Array.from({ length: 8 }, (_, i) => ` stage staging: step ${String(i + 1)} ok`),
	'-  { name: "onebox", traffic: 1, bake: "30m" },',
	'+  { name: "onebox", traffic: 1, bake: "1h" },',
	...Array.from({ length: 4 }, (_, i) => ` stage wave1: step ${String(i + 1)} ok`),
].join("\n");

const diffBefore = 'stages: [\n  "staging",\n  "onebox",\n  "wave1",\n]';
const diffAfter = 'stages: [\n  "staging",\n  "onebox",\n  "wave2",\n  "full",\n]\nnotify: "session"';

export const cases: Record<string, () => JSX.Element> = {
	// Value-bearing form controls: see `checks` below.
	Textarea: () => <Textarea value={'hello <b> & "you"'} />,
	"Textarea (multi-line)": () => <Textarea value={"line one\nline two"} onInput={noop} />,
	"Textarea (uncontrolled)": () => <Textarea placeholder="notes" />,
	Select: () => (
		<Select value="b" onChange={noop}>
			<option value="a">a</option>
			<option value="b">b</option>
			<option value="c">c</option>
		</Select>
	),
	"Select (options from For)": () => (
		<Select value="c">
			<For each={letters}>{(letter) => <option value={letter}>{letter}</option>}</For>
		</Select>
	),
	"Select (optgroup, escaped value)": () => (
		<Select value={'q"&<'}>
			<optgroup label="group">
				<option value="a">a</option>
				<option value={'q"&<'}>quoted</option>
			</optgroup>
		</Select>
	),
	"Select (uncontrolled)": () => (
		<Select>
			<option value="a">a</option>
			<option value="b">b</option>
		</Select>
	),
	"Textarea after Selects": () => (
		<div>
			<div>
				<Textarea placeholder="x" />
				<Select>
					<option value="1">1</option>
				</Select>
				<Textarea data-demo="w1" value="static" />
			</div>
			<div>
				<Select>
					<option value="1">1</option>
				</Select>
				<Textarea data-demo="w2" value="static" />
			</div>
			<div>
				<Textarea placeholder="x" />
				<Select>
					<option value="">1</option>
					<option value="1">1</option>
				</Select>
				<Select error>
					<option value="1">1</option>
				</Select>
				<Select disabled>
					<option value="">d</option>
				</Select>
				<Textarea data-demo="w3" value="static" />
			</div>
		</div>
	),
	Input: () => <Input value="typed" onInput={noop} />,
	// defaultExpandDepth 2: the root and /stages start expanded, so an expanded
	// container's preview is in the server markup.
	"JsonTree nested": () => <JsonTree value={RUN} label="run" defaultExpandDepth={2} />,
	Checkbox: () => <Checkbox label="on" checked onChange={noop} />,
	Toggle: () => <Toggle label="on" checked onChange={noop} />,
	ChipInput: () => <ChipInput value={["one", "two"]} onChange={noop} />,
	"Combobox (select)": () => (
		<Combobox label="repo" options={[{ value: "atlas", label: "Atlas" }]} value="atlas" onChange={noop} clearable />
	),
	"Combobox (free)": () => (
		<Combobox
			mode="free"
			label="search"
			options={[
				{ value: "atlas", label: "Atlas" },
				{ value: "pulse", label: "Pulse" },
			]}
			value={'typed "text" & more'}
			onChange={noop}
			onCommit={noop}
		/>
	),
	"Combobox (async select)": () => (
		<Combobox
			label="person"
			loadOptions={() => {
				async_loader_calls += 1;
				return Promise.resolve([{ value: "grace", label: "Grace Hopper" }]);
			}}
			value={null}
			onChange={noop}
		/>
	),
	"Combobox (hideLabel)": () => (
		<Combobox
			label="repo"
			options={[{ value: "atlas", label: "Atlas" }]}
			value="atlas"
			onChange={noop}
			clearable
			hideLabel
		/>
	),
	RadioGroup: () => (
		<RadioGroup
			label="Rollout"
			name="rollout"
			value="onebox"
			onChange={noop}
			options={[
				{ value: "staging", label: "Staging" },
				{ value: "onebox", label: "Onebox" },
			]}
		/>
	),
	"RadioGroup (legend sr-only)": () => (
		<RadioGroup
			label="Rollout"
			name="rollout"
			value="onebox"
			onChange={noop}
			hideLabel
			options={[{ value: "onebox", label: "Onebox" }]}
		/>
	),
	Slider: () => <Slider label="deploy size" value={40} onChange={noop} />,
	"Slider (range)": () => <Slider label="price" range value={[20, 70]} onChange={noop} />,
	"Slider (hideLabel)": () => <Slider label="deploy size" value={40} hideLabel onChange={noop} />,
	NumberInput: () => <NumberInput label="replicas" min={0} max={12} value={4} onChange={noop} />,
	"NumberInput (hideLabel)": () => (
		<NumberInput label="replicas" min={0} max={12} value={4} hideLabel onChange={noop} />
	),
	FileDrop: () => (
		<FileDrop onFiles={noop} accept=".csv" hint="or drop .csv here · up to 10 MB" dropHint="release to import" />
	),
	Calendar: () => <Calendar value="2026-12-18" today="2026-12-14" onChange={noop} />,
	// One day at each level (thresholds explicit: [1, 4, 8]), so the level classes and the void
	// padding of the year's first and last week are pinned on both sides.
	"CalendarHeatmap year": () => (
		<CalendarHeatmap
			label="runs"
			start="2026-01-01"
			end="2026-12-18"
			weekStartsOn={1}
			thresholds={[1, 4, 8]}
			values={{ "2026-01-15": 12, "2026-02-01": 0, "2026-03-08": 3, "2026-06-21": 7, "2026-12-18": 9 }}
			onSelect={noop}
		/>
	),
	DatePicker: () => <DatePicker label="release date" value="2026-12-18" today="2026-12-14" onChange={noop} />,
	"DatePicker (hideLabel)": () => (
		<DatePicker label="release date" value="2026-12-18" today="2026-12-14" onChange={noop} hideLabel />
	),
	"Progress (hideLabel)": () => <Progress value={0.5} label="quota" hideLabel />,
	Splitter: () => (
		<Splitter
			label="editor"
			start={<div>left pane</div>}
			end={<div>right pane</div>}
			defaultValue={40}
			onChange={noop}
		/>
	),
	// Icon inside a Button slot: the icon is JSX the slot consumer must not build twice.
	"Button (pressed, icon slot)": () => (
		<Button variant="ghost" icon label="bookmark" pressed>
			<IconBookmark filled />
		</Button>
	),
	Accordion: () => (
		<Accordion type="single" defaultValue="a">
			<AccordionItem value="a" trigger="item a">
				<p>content a</p>
			</AccordionItem>
			<AccordionItem value="b" trigger="item b">
				<p>content b</p>
			</AccordionItem>
		</Accordion>
	),
	// Open item + heading wrapper: the open path through Collapsible's `<Show when={isOpen()}>`.
	"Collapsible (open)": () => (
		<Collapsible trigger="more" headingLevel={3} defaultOpen>
			hidden
		</Collapsible>
	),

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
	// The menu opens by interaction only, so this proves the closed markup (trigger + item slot) hydrates.
	"Dropdown (closed, trigger + shortcut)": () => (
		<Dropdown trigger={(trigger) => <button {...trigger}>menu</button>}>
			<DropdownMenu>
				<DropdownItem shortcut={<Kbd>⌘K</Kbd>}>palette</DropdownItem>
			</DropdownMenu>
		</Dropdown>
	),
	// 0.4.0: the new props render nothing while closed — the closed markup must hydrate unchanged.
	"Dropdown (closed, avoidCollisions false)": () => (
		<Dropdown avoidCollisions={false} trigger={(trigger) => <button {...trigger}>menu</button>}>
			<DropdownMenu>
				<DropdownItem>rename</DropdownItem>
			</DropdownMenu>
		</Dropdown>
	),
	// The menu opens by interaction only (right-click / Shift+F10), so this proves the closed
	// markup — the region slot and the unread menu slot — hydrates unchanged.
	"ContextMenu (closed)": () => (
		<ContextMenu
			menu={
				<DropdownMenu align="start">
					<DropdownItem>cut</DropdownItem>
				</DropdownMenu>
			}
		>
			<div>right-click region</div>
		</ContextMenu>
	),
	"Toolbar (with dropdown trigger + pressed)": () => (
		<Toolbar label="Format">
			<Button variant="ghost" pressed>
				bold
			</Button>
			<ToolbarSeparator />
			<Dropdown
				trigger={(trigger) => (
					<Button variant="secondary" {...trigger}>
						more
					</Button>
				)}
			>
				<DropdownMenu>
					<DropdownItem>rename</DropdownItem>
				</DropdownMenu>
			</Dropdown>
		</Toolbar>
	),
	"Popover (closed, avoidCollisions false)": () => (
		<Popover label="filters" avoidCollisions={false} trigger={(trigger) => <button {...trigger}>filters</button>}>
			<span>content</span>
		</Popover>
	),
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
	"ListRow (clamp, plain title)": () => (
		<ListRow
			title="A long title that will not fit on one line and clamps to two instead"
			subtitle="example.com · 2h"
			titleLines={2}
			leadingAlign="first-line"
			trailingAlign="start"
			trailing={
				<Badge size="sm" shape="plain">
					12
				</Badge>
			}
		/>
	),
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
	// The tail while following: SSR renders the last window deterministically (the
	// view offset is maxScrollTop, since the server has no DOM scrollTop).
	"LogViewer following": () => <LogViewer lines={logLines(500)} label="run log" height={200} rowHeight={20} />,
	// The `empty` JSX slot through slot(): the fallback branch is the whole render here.
	"LogViewer empty slot": () => (
		<LogViewer lines={[]} label="run log" height={120} empty={<p class="log-viewer-empty-demo">Nothing yet</p>} />
	),
	// Unified default: tone rows, sr-only prefixes, numbers and a fold row are all server-rendered.
	"DiffView patch": () => <DiffView patch={diffPatch} label="pipeline.ts diff" fileName="pipeline.ts" />,
	// Split mode pairs removed→added halves; the insertion gets an empty left half.
	"DiffView split": () => <DiffView before={diffBefore} after={diffAfter} label="config diff" mode="split" />,
	NavList: () => (
		<NavList label="docs" value="hacker-news">
			<NavItem value="inbox" count={12} leading={<i>▣</i>} trailing={<Badge>new</Badge>}>
				Inbox
			</NavItem>
			<NavGroup title="Projects" collapsible defaultOpen={false}>
				<NavItem value="atlas" count={4}>
					Atlas
				</NavItem>
			</NavGroup>
			<NavGroup title="Feeds">
				<NavItem value="hacker-news" href="#hacker-news">
					Hacker News
				</NavItem>
			</NavGroup>
		</NavList>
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
	"Separator (labelled horizontal)": () => (
		<div class="stack stack-sm">
			<Separator>or</Separator>
			<Separator decorative={false} />
		</div>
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
	"Timeline (expandable body)": () => (
		<Timeline items={[{ id: 1, title: "gate verdict", children: <span>approved by you</span> }]} />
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
	"Status (dot)": () => <Status state="pending" variant="dot" />,
	// The table rendered directly beneath a `<Show>` slot, with JSX in `header` and `empty`, so a
	// slot read twice would break hydration.
	DataTable: () => (
		<Show when={true}>
			<DataTable
				columns={[{ key: "name", header: <span>name</span> }]}
				rows={[{ name: "row" }]}
				rowKey={(row) => row.name}
				empty={<em>no rows</em>}
			/>
		</Show>
	),
	// Mixed-case and accented fixture: the sort order must be identical before and after
	// hydration (the collator is pinned to "en", AD4).
	"DataTable sortable": () => (
		<DataTable
			columns={[
				{ key: "name", header: <span>name</span>, sortable: true },
				{
					key: "duration",
					header: "duration",
					numeric: true,
					sortable: true,
					sortValue: (row: { name: string; duration: number }) => row.duration,
				},
			]}
			rows={[
				{ name: "édit", duration: 3 },
				{ name: "Banana", duration: 1 },
				{ name: "apple", duration: 2 },
			]}
			rowKey={(row) => row.name}
			defaultSort={{ key: "name", direction: "ascending" }}
		/>
	),
	// One row pre-selected, so `data-selecting` is in the server markup at first paint.
	"DataTable selectable": () => (
		<DataTable
			columns={[{ key: "name", header: "name", sortable: true }]}
			rows={[{ name: "a" }, { name: "b" }, { name: "c" }]}
			rowKey={(row) => row.name}
			selectable
			defaultSelected={["b"]}
		/>
	),
	// Rows are generated inside the case (never at module scope).
	"DataTable virtual": () => (
		<DataTable
			columns={[{ key: "name", header: "name" }]}
			rows={Array.from({ length: 10 }, (_, i) => ({ name: `row ${String(i)}` }))}
			rowKey={(row) => row.name}
			virtual={{ height: 60, rowHeight: 20 }}
		/>
	),
	MiniChart: () => (
		<MiniChart ariaLabel="requests" series={[{ id: "r", label: "requests", points: [] }]} empty={<b>none</b>} />
	),
	Tree: () => (
		<Tree
			nodes={[{ id: "1", label: "root", data: "root body", children: [{ id: "2", label: "leaf", data: "leaf body" }] }]}
			defaultExpanded={["1"]}
			renderBody={(node) => <p>body for {node.data}</p>}
		/>
	),
	Tabs: () => (
		<Tabs defaultValue="a">
			<TabList>
				<Tab value="a">a</Tab>
				<Tab value="b" href="/b">
					b
				</Tab>
			</TabList>
			<TabPanel value="a">panel</TabPanel>
		</Tabs>
	),
	// Tab must work without a Tabs parent (the Astro-island path): its context is
	// nullable after the port, so a standalone Tab hydrates unchanged.
	"Tab (no Tabs parent)": () => <Tab value="a">a</Tab>,
	// Nested rows (Show/For under the treegrid), a JSX column cell, a mark and the shared axis.
	"Waterfall nested": () => (
		<Waterfall
			spans={waterfallSpans()}
			label="run trace"
			marks={[{ time: 500, label: "p95" }]}
			columns={[{ key: "kind", header: "kind", render: (span) => <b>{span.tone ?? "ok"}</b> }]}
		/>
	),
	// OverlapFinder (1.3.0): the Halden fixture with its derived first-fit proposal and day shift.
	"OverlapFinder day": () => (
		<OverlapFinder
			label="Billing API access review"
			description="45 min · Tue 12 Jan 2027"
			lanes={haldenLanes}
			range={haldenRange}
			duration={haldenDuration}
		/>
	),
	// A filled actions slot (JSX read through slot()) beside a controlled proposal.
	"OverlapFinder actions": () => (
		<OverlapFinder
			label="Billing API access review"
			lanes={haldenLanes}
			range={haldenRange}
			duration={haldenDuration}
			proposal={haldenSlots[1]}
			actions={
				<>
					<Button variant="ghost" size="sm">
						Other slots
					</Button>
					<Button variant="primary" size="sm">
						Propose 15:15 UTC
					</Button>
				</>
			}
		/>
	),
	// [anchor: impact-preview] both folds, a detail and a role on the removed line
	"ImpactPreview folded": () => (
		<ImpactPreview
			label="access · billing-api"
			removed={[{ id: "kai", name: "Kai Brennan", detail: "2 open reviews", role: "guest" }]}
			added={["Aiko", "Ben", "Chloé", "Dev", "Elif", "Felix"].map((name) => ({
				id: name,
				name,
				role: "developer",
			}))}
			unchanged={[
				{ id: "priya", name: "Priya Raman" },
				{ id: "jonas", name: "Jonas Weber" },
			]}
			unchangedSummary="Platform team"
			addedVisible={4}
		/>
	),
	// [anchor: impact-preview] nothing to fold
	"ImpactPreview unfolded": () => (
		<ImpactPreview
			label="access · docs"
			removed={[]}
			added={[{ id: "aiko", name: "Aiko", role: "viewer" }]}
			unchanged={[]}
		/>
	),
	// SettingTrace (1.3.0): a source Badge, an inherits Badge, a plain overridden caption, the footer's split "from" parts.
	"SettingTrace layers": () => (
		<SettingTrace
			label="Required approvals"
			settingKey="deploy.approvals.required"
			layers={[
				{ kind: "set", scope: "default", name: "Built-in", value: 1, setBy: "system" },
				{ kind: "set", scope: "org", name: "Halden", value: 2, setBy: "dana" },
				{ kind: "set", scope: "team", name: "Platform", value: 3, setBy: "priya" },
				{ kind: "inherit", scope: "project", name: "billing-api" },
			]}
		/>
	),
	// OtpInput (1.3.0): slots rendered from the value, the input bound as a property (no server-only child).
	"OtpInput partial": () => <OtpInput label="Verification code" defaultValue="4829" />,
	// Siblings before and after: a hydration-id drift in the slots would show up on the later components.
	"OtpInput after NumberInput": () => (
		<div>
			<NumberInput label="replicas" min={0} max={12} value={4} onChange={noop} />
			<OtpInput label="Verification code" defaultValue="4829" />
			<OtpInput label="Backup code" hideLabel value="123456" error aria-describedby="otp-error" />
			<Textarea data-demo="after-otp" value="static" />
		</div>
	),
	// JSX in both slots, with siblings before and after: the trigger resolves once and the content
	// is read once, so later siblings' hydration keys stay aligned.
	"HoverCard mention": () => (
		<>
			<Badge>before</Badge>
			<HoverCard content={<span>Priya Raman · Platform lead</span>}>
				<a href="#priya">@priya</a>
			</HoverCard>
			<Badge>after</Badge>
		</>
	),
	Tooltip: () => (
		<>
			<Badge>before</Badge>
			<Tooltip content={<b>Copies the run id</b>}>
				<button type="button">copy</button>
			</Tooltip>
			<Badge>after</Badge>
		</>
	),
	// Modal renders nothing on the server (the dialog opens client-side), so the case needs siblings
	// to have markup at all: a JSX body, retryFocus and confirmDisabled must not shift their keys.
	"AlertDialog body": () => (
		<div>
			<p>before</p>
			<AlertDialog open title="Verify" description="Enter the code." confirmDisabled retryFocus={() => undefined}>
				<input aria-label="code" />
			</AlertDialog>
			<p>after</p>
		</div>
	),
};

// --- CommentThread (1.4.0): appended as one self-contained block ---
import { CommentThread, type CommentItem, type DeletedComment, type LiveComment } from "../src/index";

const threadTime = (): LiveComment<string>["time"] => ({ text: "2h ago", iso: "2026-12-26T10:00:00Z" });
const threadLive = (
	id: string,
	author: string,
	body: string,
	replies?: readonly CommentItem<string>[],
): LiveComment<string> => ({
	id,
	author,
	time: threadTime(),
	body,
	replies,
});
const threadDeleted = (id: string, replies?: readonly CommentItem<string>[]): DeletedComment<string> => ({
	id,
	deleted: true,
	replies,
});

/** Ana's replies start at level 3: a narrow "Continue thread" section, closed by default here. */
const threadNested = (): CommentItem<string>[] => [
	threadLive("t-maya", "Maya Chen", "Can the same person hold two seats?", [
		threadLive("t-tom", "Tom Ellis", "Yes, on a single booking.", [
			threadLive("t-ana", "Ana Díaz", "What if only one seat is paid for?", [
				threadLive("t-tom-2", "Tom Ellis", "The unpaid seat goes back on sale.", [
					threadLive("t-alexandra", "Alexandra van den Berg", "I found that event in the log."),
				]),
			]),
		]),
		threadLive("t-sam", "Sam Patel", "We hit this on mobile too."),
	]),
	threadLive("t-lena", "Lena Park", "Is there parking?"),
	threadDeleted("t-gone", [threadLive("t-reply", "Ana Díaz", "Still reachable.")]),
];

Object.assign(cases, {
	// A heading, a Select, the thread, a second CommentThread and a Textarea with a value, so a
	// hydration-key drift shows in a later sibling.
	"CommentThread nested": () => (
		<div>
			<h2>Alterations fitting</h2>
			<Select value="newest" onChange={noop}>
				<option value="newest">Newest</option>
			</Select>
			<CommentThread
				label="Booking thread"
				items={threadNested()}
				renderBody={(body: string) => <p>{body}</p>}
				onReply={noop}
				defaultCollapsed={["t-ana"]}
			/>
			<CommentThread
				label="Second thread"
				items={[threadLive("u-only", "Priya Raman", "One comment here.")]}
				renderBody={(body: string) => <p>{body}</p>}
				onComment={noop}
			/>
			<Textarea data-demo="after-thread" value="kept" />
		</div>
	),
	"CommentThread empty": () => (
		<CommentThread
			label="Empty thread"
			items={[]}
			renderBody={(body: string) => <p>{body}</p>}
			onComment={noop}
			text={{ emptyDescription: "Ask a question about this booking." }}
		/>
	),
	// Permalinks and byline toggles, with a later sibling to catch hydration-key drift.
	"CommentThread reading": () => (
		<div>
			<CommentThread
				label="Discussion"
				collapse="comment"
				items={[
					{
						...threadLive("h-ask", "Priya Raman", "A question.", [threadLive("h-answer", "Ana Díaz", "An answer.")]),
						time: { ...threadTime(), href: "#h-ask" },
					},
					threadDeleted("h-gone", [threadLive("h-kid", "Sam Patel", "Still here.")]),
				]}
				renderBody={(body: string) => <p>{body}</p>}
				defaultCollapsed={["h-ask"]}
			/>
			<Textarea data-demo="after-reading" value="kept" />
		</div>
	),
	// No handlers: no Reply, no More menu, no Add comment.
	"CommentThread read-only": () => (
		<CommentThread
			label="Archive"
			items={[
				threadLive("r-only", "Priya Raman", "One comment here.", [threadLive("r-reply", "Ana Díaz", "A reply.")]),
			]}
			renderBody={(body: string) => <p>{body}</p>}
		/>
	),
});

const field = (root: Element, selector: string) => {
	const el = root.querySelector(selector);
	return el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || el instanceof HTMLInputElement
		? el
		: null;
};
/**
 * The value a <select> shows on first paint, from the markup: the last `selected` option, else the
 * first option (HTML's rule). happy-dom's own `.value` after `innerHTML` is unreliable for selects
 * (it picks the wrong index), so the server phase reads the attributes.
 */
const firstPaintSelectValue = (select: HTMLSelectElement) => {
	const options = [...select.querySelectorAll("option")];
	const chosen = options.filter((option) => option.hasAttribute("selected")).at(-1) ?? options.at(0);
	return chosen ? (chosen.getAttribute("value") ?? chosen.textContent) : "";
};
const valueIs =
	(selector: string, expected: string) =>
	(root: Element, phase: "server" | "hydrated"): string[] => {
		const el = field(root, selector);
		if (!el) return [`no ${selector}`];
		const actual = phase === "server" && el instanceof HTMLSelectElement ? firstPaintSelectValue(el) : el.value;
		return actual === expected
			? []
			: [`${selector} shows ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`];
	};
const checkedIs =
	(selector: string, expected: boolean) =>
	(root: Element): string[] => {
		const el = field(root, selector);
		if (!(el instanceof HTMLInputElement)) return [`no ${selector}`];
		return el.checked === expected ? [] : [`${selector}.checked is ${String(el.checked)}`];
	};

/** The async Combobox's loader only runs while the panel is open — never at first paint. */
const asyncLoaderNeverRan = (root: Element): string[] => {
	const input = field(root, "input");
	return [
		...(input?.getAttribute("aria-expanded") === "false" ? [] : ["async combobox is not aria-expanded=false"]),
		...(root.querySelector('[role="listbox"]') === null ? [] : ["async combobox rendered a listbox"]),
		...(async_loader_calls === 0 ? [] : [`loader ran ${String(async_loader_calls)} time(s)`]),
	];
};

/** The caption names the control on first paint; absent under hideLabel. */
const captionIs =
	(expected: string | null) =>
	(root: Element): string[] => {
		const caption = root.querySelector(".field-caption");
		if (expected === null) return caption === null ? [] : ["caption rendered under hideLabel"];
		return caption?.textContent === expected ? [] : [`caption shows ${JSON.stringify(caption?.textContent)}`];
	};

/**
 * The nth OtpInput's first paint: the input's value, the digit in every slot (comma-joined, empty
 * slots as ""), and no active slot or caret before anything is focused.
 */
const otpFirstPaint =
	(index: number, value: string, digits: string) =>
	(root: Element): string[] => {
		const box = root.querySelectorAll(".otp-input-box").item(index);
		const slots = [...box.querySelectorAll(".otp-input-slot")].map((slot) => slot.textContent).join(",");
		return [
			box.querySelector<HTMLInputElement>(".otp-input-field")?.value === value
				? ""
				: `otp ${String(index)} lost its value`,
			slots === digits ? "" : `otp ${String(index)} slots show ${slots}`,
			box.querySelectorAll(".otp-input-sep").length === 1 ? "" : `otp ${String(index)} separator count`,
			box.querySelector("[data-active], .otp-input-caret") === null ? "" : `otp ${String(index)} active before focus`,
		].filter(Boolean);
	};

/** Assertions on the parsed server markup and on the hydrated DOM (`test/hydration.ts`). */
export const checks: Partial<Record<string, (root: Element, phase: "server" | "hydrated") => string[]>> = {
	Textarea: valueIs("textarea", 'hello <b> & "you"'),
	"Textarea (multi-line)": valueIs("textarea", "line one\nline two"),
	"Textarea (uncontrolled)": valueIs("textarea", ""),
	Select: valueIs("select", "b"),
	"Select (options from For)": valueIs("select", "c"),
	"Select (optgroup, escaped value)": valueIs("select", 'q"&<'),
	"Select (uncontrolled)": valueIs("select", "a"),
	Input: valueIs("input", "typed"),
	Checkbox: checkedIs("input", true),
	Toggle: checkedIs("input", true),
	RadioGroup: checkedIs('input[value="onebox"]', true),
	"RadioGroup (legend sr-only)": (root) => {
		const legend = root.querySelector("legend");
		return [
			legend?.classList.contains("sr-only") ? "" : "hidden legend is not sr-only",
			legend?.textContent === "Rollout" ? "" : "hidden legend lost its text",
			checkedIs('input[value="onebox"]', true)(root).join(""),
		].filter(Boolean);
	},
	Slider: (root, phase) => [...valueIs("input", "40")(root, phase), ...captionIs("deploy size")(root)],
	"Slider (range)": valueIs("input", "20"),
	"Slider (hideLabel)": (root, phase) => [...valueIs("input", "40")(root, phase), ...captionIs(null)(root)],
	"Combobox (select)": (root, phase) => [...valueIs("input", "Atlas")(root, phase), ...captionIs("repo")(root)],
	"Combobox (free)": valueIs("input", 'typed "text" & more'),
	"Combobox (async select)": asyncLoaderNeverRan,
	"Combobox (hideLabel)": (root, phase) => [...valueIs("input", "Atlas")(root, phase), ...captionIs(null)(root)],
	NumberInput: (root, phase) => [...valueIs(".number-input-field", "4")(root, phase), ...captionIs("replicas")(root)],
	"NumberInput (hideLabel)": (root, phase) => [
		...valueIs(".number-input-field", "4")(root, phase),
		...captionIs(null)(root),
	],
	FileDrop: (root) => {
		const hint = root.querySelector(".file-drop-hint");
		return hint?.textContent === "or drop .csv here · up to 10 MB" ? [] : ["file-drop hint lost on hydration"];
	},
	Calendar: (root) => {
		const day = root.querySelector('[data-date="2026-12-18"]');
		if (!day) return ["no cell [data-date=2026-12-18]"];
		// aria-selected sits on the gridcell wrapper, not the day button.
		return day.parentElement?.getAttribute("aria-selected") === "true" ? [] : ["selected cell lost aria-selected"];
	},
	DatePicker: (root, phase) => [...valueIs("input", "2026-12-18")(root, phase), ...captionIs("release date")(root)],
	"CalendarHeatmap year": (root) => {
		const roving = root.querySelector('[data-roving="true"]');
		const level4 = root.querySelector('[data-date="2026-12-18"]');
		const level0 = root.querySelector('[data-date="2026-02-01"]');
		const readout = root.querySelector(".calendar-heatmap-readout");
		return [
			root.querySelector('[role="grid"]')?.getAttribute("aria-label") === "runs" ? "" : "the grid lost its label",
			root.querySelectorAll('[role="row"]').length === 7 ? "" : "the grid does not have 7 weekday rows",
			roving?.getAttribute("data-date") === "2026-12-18" ? "" : "the roving tab stop is not the end date",
			level4?.getAttribute("aria-label") === "9 runs on Friday, December 18, 2026"
				? ""
				: `the level-4 cell label is ${JSON.stringify(level4?.getAttribute("aria-label"))}`,
			level4?.classList.contains("calendar-heatmap-l4") ? "" : "the 9-run day is not level 4",
			level0?.classList.contains("calendar-heatmap-l0") ? "" : "the zero day is not level 0",
			root.querySelector(".calendar-heatmap-void") ? "" : "the padded week cells are not voids",
			readout?.textContent === "9 runs on Friday, December 18, 2026" ? "" : "the readout line is wrong",
		].filter(Boolean);
	},
	"DatePicker (hideLabel)": (root, phase) => [...valueIs("input", "2026-12-18")(root, phase), ...captionIs(null)(root)],
	"Progress (hideLabel)": (root) => {
		const bar = root.querySelector('[role="progressbar"]');
		return [
			bar?.getAttribute("aria-label") === "quota" ? "" : "hidden progress bar lost its aria-label",
			root.querySelector(".progress-head") === null ? "" : "head row rendered under hideLabel",
		].filter(Boolean);
	},
	Splitter: (root) => {
		const pane = root.querySelector(".splitter-pane");
		if (!pane) return ["no splitter pane"];
		return [
			pane.textContent === "left pane" ? "" : `first pane shows ${JSON.stringify(pane.textContent)}`,
			root.querySelector(".splitter-gutter")?.getAttribute("aria-valuenow") === "40"
				? ""
				: "gutter aria-valuenow is not 40",
		].filter(Boolean);
	},
	"ContextMenu (closed)": (root) => {
		const region = root.querySelector(".context-menu > div");
		return region?.textContent === "right-click region" ? [] : ["context-menu region lost on hydration"];
	},
	"Toolbar (with dropdown trigger + pressed)": (root) => {
		const bold = [...root.querySelectorAll("button")].find((el) => el.textContent === "bold");
		if (!bold) return ["missing bold button"];
		return [
			bold.getAttribute("aria-pressed") === "true" ? "" : "aria-pressed lost on the bold button",
			root.querySelector('[role="toolbar"]')?.textContent.includes("more") ? "" : "dropdown trigger text lost",
		].filter(Boolean);
	},
	Accordion: (root) => {
		const trigger = root.querySelector(".collapsible-trigger");
		if (!trigger) return ["missing collapsible trigger"];
		const content = root.querySelector(".collapsible-content");
		if (!content) return ["missing collapsible content"];
		return [
			trigger.textContent.includes("item a") ? "" : "trigger label lost",
			content.textContent.includes("content a") ? "" : "open item's content missing",
		].filter(Boolean);
	},
	"Collapsible (open)": (root) => {
		const trigger = root.querySelector(".collapsible-trigger");
		if (!trigger) return ["missing collapsible trigger"];
		const heading = root.querySelector("h3.collapsible-heading");
		const content = root.querySelector(".collapsible-content");
		return [
			heading === null ? "missing h3 heading wrapper" : "",
			content?.textContent.includes("hidden") ? "" : "open item's content missing",
			trigger.getAttribute("aria-expanded") === "true" ? "" : "trigger not aria-expanded",
		].filter(Boolean);
	},
	"Timeline (expandable body)": (root) => {
		const body = root.querySelector(".timeline-body");
		if (!body) return ["missing timeline body"];
		return [
			body.textContent === "approved by you" ? "" : "timeline body content lost on hydration",
			body.hasAttribute("hidden") ? "" : "closed timeline body is not hidden",
		].filter(Boolean);
	},
	NavList: (root) => {
		const current = root.querySelector('[data-nav-item="hacker-news"]');
		if (!current) return ["missing current nav item"];
		return [
			current.getAttribute("aria-current") === "page" ? "" : "link item lost aria-current=page",
			current.getAttribute("tabindex") === "0" ? "" : "the current item lost the SSR tab stop",
			root.querySelector('[data-nav-item="atlas"]')?.getAttribute("aria-current") === null
				? ""
				: "item inside the collapsed group wrongly aria-current",
		].filter(Boolean);
	},
	"Separator (labelled horizontal)": (root, phase) => {
		const labelled = root.querySelector(".separator-has-label");
		if (!labelled) return ["missing labelled separator"];
		const failures = [
			phase === "server" || labelled.querySelector(".separator-label") ? "" : "label lost on hydration",
			labelled.querySelector(".separator-label")?.textContent === "or" ? "" : "label text mismatch",
		].filter(Boolean);
		const plain = [...root.querySelectorAll(".separator")].at(1);
		if (!plain || plain.getAttribute("role") !== "separator") failures.push("non-decorative role mismatch");
		return failures;
	},
	Tree: (root) => {
		const body = root.querySelector(".tree-body");
		return body?.textContent === "body for root body" ? [] : ["renderBody content lost on hydration"];
	},
	"JsonTree nested": (root) => {
		const stages = root.querySelector('[data-tree-id="/stages"]');
		if (!stages) return ["missing /stages row"];
		const preview = stages.querySelector(".json-tree-preview");
		return [
			stages.getAttribute("aria-expanded") === "true" ? "" : "/stages is not expanded",
			preview?.textContent === EXPECTED_STAGES_PREVIEW
				? ""
				: `stages preview shows ${JSON.stringify(preview?.textContent)}`,
			...[0, 1, 2, 3].map((i) =>
				root.querySelector(`[data-tree-id="/stages/${String(i)}"]`) ? "" : `missing /stages/${String(i)} row`,
			),
		].filter(Boolean);
	},
	// 500 lines at height 200 / rowHeight 20, following: the window is start 487, end 500,
	// so padTop is 9740px and the last rendered line is #500.
	"LogViewer following": (root) => {
		const last = [...root.querySelectorAll("li.log-viewer-line")].at(-1);
		const list = root.querySelector("ol.log-viewer-lines");
		const viewer = root.querySelector(".log-viewer");
		const viewport = root.querySelector(".log-viewer-viewport");
		return [
			last?.getAttribute("aria-posinset") === "500" ? "" : "the last line lost aria-posinset=500",
			last?.getAttribute("aria-setsize") === "500" ? "" : "the last line lost aria-setsize=500",
			list?.getAttribute("style")?.includes("9740px") ? "" : "the list style lost the padTop px value",
			viewer?.hasAttribute("data-following") ? "" : "the root is not data-following",
			root.querySelector(".log-viewer-pill") === null ? "" : "a pill rendered while following",
			viewport?.getAttribute("tabindex") === "0" ? "" : "the viewport lost tabindex=0",
		].filter(Boolean);
	},
	"LogViewer empty slot": (root) => {
		const empty = root.querySelector(".log-viewer-empty");
		return [
			empty?.textContent === "Nothing yet" ? "" : `the empty slot shows ${JSON.stringify(empty?.textContent)}`,
			root.querySelector(".log-viewer-viewport") === null ? "" : "a viewport rendered with no lines",
		].filter(Boolean);
	},
	"DiffView patch": (root) => {
		const diffRows = [...root.querySelectorAll<HTMLTableRowElement>("tbody tr")];
		const removed = diffRows.find((row) => row.classList.contains("diff-line-removed"));
		const added = diffRows.find((row) => row.classList.contains("diff-line-added"));
		const fold = diffRows.find((row) => row.classList.contains("diff-line-fold"));
		return [
			root.querySelector("caption")?.textContent === "pipeline.ts diff" ? "" : "the caption lost the label",
			diffRows.length === 10
				? ""
				: `expected 10 rows (fold + 3 kept + 2 changed + 4 tail), found ${String(diffRows.length)}`,
			removed?.querySelector(".sr-only")?.textContent === "removed: " ? "" : "the removed line lost its sr-only prefix",
			added?.querySelector(".sr-only")?.textContent === "added: " ? "" : "the added line lost its sr-only prefix",
			removed?.querySelector(".diff-mark-glyph")?.textContent === "−" ? "" : "the removed marker lost −",
			added?.querySelector(".diff-mark-glyph")?.textContent === "+" ? "" : "the added marker lost +",
			fold?.querySelector(".diff-fold-btn")?.getAttribute("aria-expanded") === "false"
				? ""
				: "the fold row lost aria-expanded=false",
			root.querySelector(".diff-view-stat-added")?.textContent === "+1" ? "" : "the header lost +1",
			root.querySelector(".diff-view-stat-removed")?.textContent === "−1" ? "" : "the header lost −1",
		].filter(Boolean);
	},
	"DiffView split": (root) => {
		const splitRows = [...root.querySelectorAll<HTMLTableRowElement>("tbody tr")];
		const paired = splitRows.find((row) => row.querySelector("td.diff-line-removed") !== null);
		const insertion = splitRows.find(
			(row) =>
				row.querySelector("td.diff-line-added") !== null &&
				row.querySelector("td:first-child")?.className === "diff-no",
		);
		return [
			root.querySelector("table")?.getAttribute("data-mode") === "split" ? "" : "the table lost data-mode=split",
			splitRows.length === 7 ? "" : `expected 7 rows, found ${String(splitRows.length)}`,
			paired?.querySelectorAll("td").length === 6 ? "" : "the paired row lost its 6 cells",
			paired?.querySelector(".sr-only")?.textContent === "removed: " ? "" : "the paired row lost its removed prefix",
			paired?.querySelector("td.diff-line-added") !== null ? "" : "the paired row lost its added right half",
			insertion?.querySelector("td.diff-no")?.textContent === "" ? "" : "the insertion kept a left number",
			root.querySelector(".diff-side-start") !== null ? "" : "the right half lost its edge cell",
		].filter(Boolean);
	},
	DataTable: (root, phase) => {
		const cell = [...root.querySelectorAll("td")].find((el) => el.textContent === "row");
		const failures = cell ? [] : ["data-table cell lost on hydration"];
		if (phase === "server" && normalizeSsr(root.innerHTML) !== EXPECTED_DATA_TABLE_SSR) {
			failures.push(`server markup drifted from 1.0.0: ${JSON.stringify(normalizeSsr(root.innerHTML))}`);
		}
		return failures;
	},
	"DataTable sortable": (root) => {
		const sortedTh = root.querySelector('th[aria-sort="ascending"]');
		const failures = sortedTh ? [] : ["missing aria-sort=ascending th"];
		const icons = [...root.querySelectorAll(".data-table-sort-icons svg")];
		if (icons.length !== 4) failures.push(`expected 4 sort arrows, found ${String(icons.length)}`);
		if (icons.length > 0 && !icons.at(0)?.hasAttribute("data-active")) {
			failures.push("the active arrow lost data-active");
		}
		const keys = [...root.querySelectorAll("tbody tr[data-key]")].map((tr) => tr.getAttribute("data-key"));
		if (keys.join(",") !== "apple,Banana,édit") failures.push(`sort order mismatch: ${keys.join(",")}`);
		return failures;
	},
	"DataTable selectable": (root, phase) => {
		const tableRoot = root.querySelector(".data-table");
		if (!tableRoot) return ["missing .data-table root"];
		const failures = [
			tableRoot.hasAttribute("data-selectable") ? "" : "missing data-selectable",
			tableRoot.hasAttribute("data-selecting") ? "" : "missing data-selecting",
			root.querySelector('[role="status"] strong')?.textContent === "1 selected"
				? ""
				: "status line wrong on first paint",
		].filter(Boolean);
		const checked = [...root.querySelectorAll("tbody input[type=checkbox]")].filter(
			(el) => el instanceof HTMLInputElement && (phase === "server" ? el.hasAttribute("checked") : el.checked),
		);
		if (checked.length !== 1 || checked.at(0)?.closest("tr")?.getAttribute("data-key") !== "b") {
			failures.push("the pre-selected row checkbox did not survive");
		}
		const rowB = root.querySelector('tbody tr[data-key="b"]');
		if (!rowB?.classList.contains("data-table-row-selected")) failures.push("row b lost the selected look");
		return failures;
	},
	"DataTable virtual": (root) => {
		const failures = [];
		const scroller = root.querySelector(".data-table-scroll");
		if (!scroller) failures.push("missing .data-table-scroll");
		else if (!scroller.getAttribute("style")?.includes("height:60px")) failures.push("scroller height lost");
		const table = root.querySelector("table");
		if (table?.getAttribute("aria-rowcount") !== "11") failures.push("aria-rowcount mismatch");
		const spacers = [...root.querySelectorAll("tbody tr.data-table-spacer")];
		if (spacers.length !== 2) failures.push(`expected 2 spacer rows, found ${String(spacers.length)}`);
		const keys = [...root.querySelectorAll("tbody tr[data-key]")].map((tr) => tr.getAttribute("data-key"));
		if (keys.join(",") !== "row 0,row 1,row 2,row 3,row 4,row 5") {
			failures.push(`window mismatch: ${keys.join(",")}`);
		}
		return failures;
	},
	MiniChart: (root) => {
		const message = root.querySelector(".mini-chart-msg");
		return message?.textContent === "none" ? [] : ["mini-chart empty slot lost on hydration"];
	},
	Tabs: (root) => {
		const active = root.querySelector('[data-tab-value="a"]');
		if (!active) return ["missing tab a"];
		return [
			active.getAttribute("aria-selected") === "true" ? "" : "active tab lost aria-selected",
			root.querySelector(".tab-panel")?.textContent === "panel" ? "" : "panel content lost",
		].filter(Boolean);
	},
	"Tab (no Tabs parent)": (root) => {
		const tab = root.querySelector('[data-tab-value="a"]');
		return tab?.textContent === "a" ? [] : ["standalone tab markup lost on hydration"];
	},
	// Everything is expanded by default: 5 rows, vault's bar at 43.4783% / 51.087% of 0–920,
	// one tab stop (the first row), a header mark label and the JSX column cell.
	"Waterfall nested": (root) => {
		const rowsSeen = [...root.querySelectorAll("tr[data-waterfall-id]")];
		const vaultBar = root.querySelector('tr[data-waterfall-id="vault"] .waterfall-bar');
		const style = (vaultBar?.getAttribute("style") ?? "").replace(/\s+/g, "");
		const stops = rowsSeen.filter((row) => row.getAttribute("tabindex") === "0");
		return [
			rowsSeen.length === 5 ? "" : `expected 5 rows, found ${String(rowsSeen.length)}`,
			rowsSeen.at(3)?.getAttribute("aria-level") === "3" ? "" : "r2 lost aria-level=3",
			style.includes("--waterfall-start:43.4783%") && style.includes("--waterfall-size:51.087%")
				? ""
				: `vault bar geometry drifted: ${style}`,
			stops.length === 1 && stops.at(0)?.getAttribute("data-waterfall-id") === "root"
				? ""
				: "the roving tab stop is not the single first row",
			root.querySelector(".waterfall-mark-label")?.textContent === "p95" ? "" : "mark label lost",
			root.querySelector('tr[data-waterfall-id="vault"] .waterfall-col')?.textContent === "error"
				? ""
				: "the column cell lost its JSX content",
			root.querySelectorAll(".waterfall-axis-cell .time-axis-tick").length > 2 ? "" : "axis ticks missing",
		].filter(Boolean);
	},
	// Two bands at 41.6667% / 47.2222%, the first-fit proposal at 14:30 and each person's local
	// time (Noah rolls into Wednesday); no actions slot, so no footer actions at all.
	"OverlapFinder day": (root) => {
		const bands = [...root.querySelectorAll(".overlap-band")].map((band) =>
			(band.getAttribute("style") ?? "").replace(/\s+/g, ""),
		);
		return overlapProblems(root, [
			bands.length === 2 &&
			bands[0]?.includes("--time-axis-at:41.6667%") &&
			bands[1]?.includes("--time-axis-at:47.2222%")
				? ""
				: `band positions drifted: ${bands.join(" | ")}`,
			overlapMeta(root, "priya") === "London · 14:30" ? "" : `priya meta: ${overlapMeta(root, "priya")}`,
			overlapMeta(root, "jonas") === "Berlin · 15:30" ? "" : `jonas meta: ${overlapMeta(root, "jonas")}`,
			overlapMeta(root, "noah") === "Adelaide · 01:00Wed" ? "" : `noah meta: ${overlapMeta(root, "noah")}`,
			root.querySelector(".overlap-proposal-label")?.textContent === "14:30–15:15" ? "" : "proposal pill drifted",
			root.querySelector(".overlap-actions") === null ? "" : "an empty actions slot rendered a footer",
		]);
	},
	// The controlled 15:15 proposal moves every local time; both footer buttons survive as JSX.
	"OverlapFinder actions": (root) => {
		const buttons = [...root.querySelectorAll(".overlap-actions button")].map((button) => button.textContent);
		return overlapProblems(root, [
			overlapMeta(root, "priya") === "London · 15:15" ? "" : `priya meta: ${overlapMeta(root, "priya")}`,
			root.querySelector(".overlap-caption")?.textContent === "UTC · local at 15:15" ? "" : "axis caption drifted",
			buttons.join("|") === "Other slots|Propose 15:15 UTC" ? "" : `actions slot lost its JSX: ${buttons.join("|")}`,
		]);
	},
	// [anchor: impact-preview]
	"ImpactPreview folded": (root) => {
		const lineItems = [...root.querySelectorAll(".impact-preview-lines > li")];
		const buttons = [...root.querySelectorAll(".impact-preview-fold-btn")];
		return [
			lineItems.length === 7 ? "" : `expected 7 lines (1 removed, 4 added, 2 folds), found ${String(lineItems.length)}`,
			buttons.map((button) => button.getAttribute("aria-expanded")).join() === "false,false"
				? ""
				: "a fold lost aria-expanded=false",
			buttons.map((button) => button.getAttribute("aria-controls")).every((id) => id === root.querySelector("ul")?.id)
				? ""
				: "a fold's aria-controls no longer names the list",
			root.querySelector(".impact-preview-header .sr-only")?.textContent ===
			"1 loses access, 6 gain access, 2 unchanged"
				? ""
				: "the sr-only summary drifted",
			root.querySelector(".impact-preview-stats")?.textContent === "−1+62 unchanged" ? "" : "the header counts drifted",
			root.querySelector(".impact-preview-line .sr-only")?.textContent === "loses access: "
				? ""
				: "the removed line lost its sr-only prefix",
			buttons.at(1)?.textContent === "2 unchanged · Platform teamexpand" ? "" : "the unchanged fold text drifted",
		].filter(Boolean);
	},
	// [anchor: impact-preview]
	"ImpactPreview unfolded": (root) =>
		[
			root.querySelectorAll(".impact-preview-lines > li").length === 1 ? "" : "expected a single line",
			root.querySelector(".impact-preview-fold-btn") === null ? "" : "a fold rendered with nothing to fold",
			root.querySelector(".impact-preview-stat-removed") === null ? "" : "the header kept an empty removed count",
		].filter(Boolean),
	// Statuses derive from the layers (the last set layer is the source) and the footer names it.
	"SettingTrace layers": (root) => {
		const statuses = [...root.querySelectorAll("tbody tr")].map((row) => row.getAttribute("data-status"));
		const badges = [...root.querySelectorAll("tbody .badge")].map((badge) => badge.textContent);
		return [
			statuses.join(",") === "overridden,overridden,source,inherits" ? "" : `statuses drifted: ${statuses.join(",")}`,
			badges.join(",") === "source,inherits" ? "" : `status badges drifted: ${badges.join(",")}`,
			root.querySelector("tfoot .setting-trace-setby")?.textContent === "from team · Platform"
				? ""
				: "the footer lost its source layer",
			root.querySelector("tfoot .setting-trace-from-scope")?.textContent === "team"
				? ""
				: "the footer scope span is missing",
			root.querySelector("caption")?.textContent === "Required approvals" ? "" : "the caption lost the label",
		].filter(Boolean);
	},
	// "4829" + two empty slots, one separator, nothing active on first paint (no focus yet).
	"OtpInput partial": otpFirstPaint(0, "4829", "4,8,2,9,,"),
	"OtpInput after NumberInput": (root, phase) => {
		const fields = [...root.querySelectorAll(".otp-input-field")];
		return [
			...otpFirstPaint(0, "4829", "4,8,2,9,,")(root),
			...otpFirstPaint(1, "123456", "1,2,3,4,5,6")(root),
			fields.at(1)?.getAttribute("aria-invalid") === "true" ? "" : "error lost aria-invalid",
			fields.at(0)?.hasAttribute("aria-invalid") ? "aria-invalid on the wrong box" : "",
			fields.at(1)?.getAttribute("aria-describedby") === "otp-error" ? "" : "aria-describedby lost",
			root.querySelectorAll(".otp-input-error").length === 1 ? "" : "error class on the wrong boxes",
			valueIs('textarea[data-demo="after-otp"]', "static")(root, phase).join(""),
			valueIs(".number-input-field", "4")(root, phase).join(""),
		].filter(Boolean);
	},
};

const overlapMeta = (root: Element, id: string): string =>
	root.querySelector(`[data-lane="${id}"] .overlap-meta`)?.textContent ?? "";

const overlapProblems = (root: Element, problems: string[]): string[] =>
	[
		...problems.filter(Boolean),
		root.querySelectorAll("ul.overlap-lanes > li").length === 4 ? "" : "lane rows lost",
		root.querySelector("p.sr-only")?.textContent.includes("14:30–16:00 UTC") === true ? "" : "summary text lost",
	].filter(Boolean);

// --- CommentThread (1.4.0): checks appended as one self-contained block ---
const threadChecks: Partial<Record<string, (root: Element, phase: "server" | "hydrated") => string[]>> = {
	"CommentThread nested": (root) => {
		const thread = root.querySelector(".comment-thread");
		const ids = [...root.querySelectorAll("[data-comment-id]")].map((el) => el.getAttribute("data-comment-id"));
		const unique = new Set(ids);
		const continueButton = thread?.querySelector(".comment-thread-continue");
		return [
			ids.length === unique.size && ids.length >= 8 ? "" : `comment ids repeat or are missing (${String(ids.length)})`,
			continueButton?.getAttribute("aria-expanded") === "false"
				? ""
				: "the closed section's Continue button is not aria-expanded=false",
			thread?.textContent.includes("Replying to") ? "" : "the 'Replying to' line is missing",
			field(root, "[data-demo='after-thread']")?.value === "kept" ? "" : "the later Textarea lost its value",
			thread?.getAttribute("aria-label") === "Booking thread" ? "" : "the first thread lost its label",
		].filter(Boolean);
	},
	"CommentThread empty": (root) => {
		const emptyTitle = root.querySelector(".empty-title");
		const addButton = root.querySelector(".comment-thread-add");
		return [
			emptyTitle?.textContent === "No comments yet" ? "" : "the empty state lost its title",
			addButton?.textContent === "Add comment" ? "" : "the add button is missing",
			root.querySelector(".comment-thread-item") === null ? "" : "an empty thread rendered rows",
		].filter(Boolean);
	},
	"CommentThread reading": (root) => {
		const asked = root.querySelector('article[data-comment-id="h-ask"]');
		return [
			asked?.querySelector(".comment-thread-permalink > time")?.textContent === "2h ago" ? "" : "the permalink is lost",
			asked?.querySelector(".comment-thread-toggle")?.getAttribute("aria-expanded") === "false"
				? ""
				: "the closed comment's toggle is not aria-expanded=false",
			asked?.querySelector(".comment-thread-body")?.hasAttribute("hidden") ? "" : "the closed body is not hidden",
			root.querySelector(".comment-thread-deleted-row .comment-thread-toggle") === null
				? "the deleted comment lost its toggle"
				: "",
			field(root, "[data-demo='after-reading']")?.value === "kept" ? "" : "the later Textarea lost its value",
		].filter(Boolean);
	},
	"CommentThread read-only": (root) =>
		[
			root.querySelector(".comment-thread-reply") === null ? "" : "a Reply button rendered without onReply",
			root.querySelector(".comment-thread-more") === null ? "" : "a More menu rendered without actions or delete",
			root.querySelector(".comment-thread-add") === null ? "" : "an Add button rendered without onComment",
			root.querySelector("[data-comment-id]") === null ? "the read-only thread lost its rows" : "",
		].filter(Boolean),
};

Object.assign(checks, threadChecks);

// --- CommandPalette descriptions (#51): one self-contained block ---
// The palette is portalled and client-only: the server markup is just the siblings.
import { CommandPalette } from "../src/index";

Object.assign(cases, {
	"CommandPalette described": () => (
		<div>
			<p>before</p>
			<CommandPalette
				open
				onClose={noop}
				onRun={noop}
				commands={[{ id: "a b", label: "Edge notes", description: "The Latency Letter" }]}
			/>
			<p>after</p>
		</div>
	),
});

const describedRowProblems = (root: Element): string[] => {
	const row = root.ownerDocument.querySelector(".command-palette-option[aria-describedby]");
	const text = (attribute: string) =>
		root.ownerDocument.getElementById(row?.getAttribute(attribute) ?? "")?.textContent;
	return [
		text("aria-labelledby") === "Edge notes" ? "" : "the option is not labelled by its label",
		text("aria-describedby") === "The Latency Letter" ? "" : "the option is not described by its description",
	].filter(Boolean);
};

Object.assign(checks, {
	"CommandPalette described": (root: Element, phase: "server" | "hydrated") =>
		phase === "server" ? [] : describedRowProblems(root),
});

// --- CommandPalette queryAction: one self-contained block ---
const queryRow = (query: string) => ({ id: "docs-search", label: `Search the docs for “${query}”` });

Object.assign(cases, {
	"CommandPalette query action": () => (
		<div>
			<p>before</p>
			<CommandPalette
				open
				onClose={noop}
				onRun={noop}
				commands={[{ id: "a", label: "Alpha" }]}
				queryAction={{ command: queryRow, onRun: noop }}
			/>
			<p>after</p>
		</div>
	),
	// JSX in the row of a closed palette must not be created while hydrating.
	"CommandPalette query action closed": () => (
		<div>
			<p>before</p>
			<CommandPalette
				open={false}
				onClose={noop}
				onRun={noop}
				commands={[]}
				queryAction={{ command: (query) => ({ ...queryRow(query), shortcut: <Kbd>S</Kbd> }), onRun: noop }}
			/>
			<Kbd>after</Kbd>
		</div>
	),
});

Object.assign(checks, {
	"CommandPalette query action": (root: Element, phase: "server" | "hydrated") => {
		if (phase === "server") return [];
		const last = [...root.ownerDocument.querySelectorAll(".command-palette-option")].at(-1);
		return last?.textContent === "Search the docs for “”" ? [] : ["the query row is not the last option"];
	},
});

// --- LogViewer selection and Waterfall selectOnFocus / labelHeader: one self-contained block ---
const pinned = (expected: string) => (root: Element, phase: "server" | "hydrated") =>
	phase === "server" && normalizeSsr(root.innerHTML) !== expected ? [normalizeSsr(root.innerHTML)] : [];

Object.assign(cases, {
	"LogViewer without selection": () => (
		<LogViewer lines={[{ id: "a", text: "one" }]} label="run log" height={60} rowHeight={20} />
	),
	"Waterfall without new props": () => (
		<Waterfall spans={[{ id: "a", label: "one", start: 0, duration: 1 }]} label="t" />
	),
});

// Server markup of 1.4.2, without hydration keys.
const logViewer142 = [
	'<div class="log-viewer" data-following="">',
	'<div class="log-viewer-viewport" role="region" aria-label="run log" tabindex="0" style="height:60px;--log-row-height:20px">',
	'<ol class="log-viewer-lines" style="padding-block:0px 0px">',
	'<li class="log-viewer-line" data-log-id="a" aria-setsize="1" aria-posinset="1">',
	'<span class="log-viewer-no">1</span><span class="log-viewer-msg">one</span></li></ol></div></div>',
].join("");

const tick142 = (percent: number, label: string, edge = ""): string =>
	`<div class="time-axis-tick"${edge} style="--time-axis-at: ${String(percent)}%"><span class="time-axis-mark"></span><span class="time-axis-label">${label}</span></div>`;

const waterfall142 = [
	'<div class="waterfall"><table class="waterfall-table" role="treegrid" aria-label="t">',
	'<thead role="rowgroup"><tr class="waterfall-row waterfall-head">',
	'<th scope="col" role="columnheader" class="waterfall-rh waterfall-rh-head">span</th>',
	'<th scope="col" role="columnheader" class="waterfall-axis-cell" aria-label="time">',
	'<div class="time-axis" aria-hidden="true">',
	tick142(0, "0 ms", ' data-edge="start"'),
	tick142(25, "0 ms"),
	tick142(50, "1 ms"),
	tick142(75, "1 ms"),
	tick142(100, "1 ms", ' data-edge="end"'),
	'</div></th></tr></thead><tbody role="rowgroup">',
	'<tr role="row" class="waterfall-row" data-waterfall-id="a" aria-level="1" aria-posinset="1" aria-setsize="1" aria-selected="false" tabindex="0">',
	'<th scope="row" role="rowheader" class="waterfall-rh" data-waterfall-cell="0" tabindex="-1"><div class="waterfall-rh-body">',
	'<span class="waterfall-guides" aria-hidden="true"></span><span class="waterfall-label">one</span></div></th>',
	'<td class="waterfall-lane" role="gridcell" data-waterfall-cell="1" aria-label="starts at 0 ms, lasts 1 ms" tabindex="-1">',
	'<span class="waterfall-bar" style="--waterfall-start: 0%; --waterfall-size: 100%" aria-hidden="true"></span>',
	'<span class="waterfall-dur" style="--waterfall-end: 100%">1 ms</span></td></tr></tbody></table></div>',
].join("");

Object.assign(checks, {
	"LogViewer without selection": pinned(logViewer142),
	"Waterfall without new props": pinned(waterfall142),
});

Object.assign(cases, {
	"LogViewer selectable following": () => (
		<LogViewer lines={logLines(500)} label="run log" height={200} selected="l495" announce />
	),
	"LogViewer selectable unfollowed": () => (
		<LogViewer lines={logLines(20)} label="run log" height={60} defaultFollow={false} onSelectedChange={noop} />
	),
	"Waterfall labelHeader": () => (
		<Waterfall spans={waterfallSpans()} label="run trace" labelHeader="Step" selectionFollowsFocus />
	),
	"DiffView unnumbered": () => (
		<DiffView patch={diffPatch} label="pipeline.ts diff" fileName="pipeline.ts" lineNumbers={false} />
	),
	"DiffView unnumbered split": () => (
		<DiffView before={diffBefore} after={diffAfter} label="config diff" mode="split" lineNumbers={false} />
	),
	"JsonTree wrap": () => <JsonTree value={RUN} label="run" defaultExpandDepth={2} wrap />,
});

const lineIdOf = (el: Element): string => el.closest("li")?.getAttribute("data-log-id") ?? "";

const selectableProblems = (root: Element, stop: string, pressed: string[]): string[] => {
	const buttons = [...root.querySelectorAll('.log-viewer-select[role="button"]')];
	const stops = buttons.filter((el) => el.getAttribute("tabindex") === "0").map(lineIdOf);
	const chosen = buttons.filter((el) => el.getAttribute("aria-pressed") === "true").map(lineIdOf);
	return [
		buttons.length > 0 ? "" : "no line buttons",
		stops.join() === stop ? "" : `tab stop is ${stops.join()}, not ${stop}`,
		chosen.join() === pressed.join() ? "" : `pressed: ${chosen.join()}`,
		root.querySelector(".log-viewer-viewport")?.getAttribute("tabindex") === "-1" ? "" : "viewport in tab order",
		buttons.every((el) => el.querySelector(".log-viewer-msg") !== null) ? "" : "a button lost its message",
	].filter(Boolean);
};

const unnumberedProblems = (root: Element, cells: number): string[] => {
	const lineRows = [...root.querySelectorAll("tbody tr:not(.diff-line-fold)")];
	return [
		root.querySelector(".diff-no") === null ? "" : "a number cell rendered",
		lineRows.every((row) => row.querySelectorAll("td").length === cells) ? "" : `a row is not ${String(cells)} cells`,
		root.querySelector(".diff-mark .sr-only")?.textContent.endsWith(": ") ? "" : "the mark cell lost its prefix",
		root.querySelector("table")?.getAttribute("data-line-numbers") === "false" ? "" : "no data-line-numbers",
	].filter(Boolean);
};

Object.assign(checks, {
	"LogViewer selectable following": (root: Element) => selectableProblems(root, "l495", ["l495"]),
	"LogViewer selectable unfollowed": (root: Element) => selectableProblems(root, "l1", []),
	"Waterfall labelHeader": (root: Element) =>
		root.querySelector(".waterfall-rh-head")?.textContent === "Step" ? [] : ["the label header is not Step"],
	"DiffView unnumbered": (root: Element) => unnumberedProblems(root, 2),
	"DiffView unnumbered split": (root: Element) => unnumberedProblems(root, 4),
	"JsonTree wrap": (root: Element) =>
		root.querySelector('.json-tree[role="tree"]')?.hasAttribute("data-wrap") ? [] : ["the tree lost data-wrap"],
});

// An empty Waterfall must not shift the hydration keys of what follows it.
Object.assign(cases, {
	"Waterfall empty then filled": () => (
		<div>
			<Waterfall spans={[]} label="empty trace" />
			<Waterfall spans={waterfallSpans()} label="run trace" />
		</div>
	),
});

// --- Empty and falsy states: one self-contained block ---
// JSX built before its condition claims a hydration key for markup the server never sent. So every
// component with an empty or falsy state is rendered that way here, with a sibling after it.
import {
	AlertDialogHost,
	Avatar,
	AvatarGroup,
	Breadcrumb,
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
	Clamp,
	CodeBlock,
	DropdownDivider,
	ListRowGroup,
	Meter,
	Modal,
	ModalBody,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	MultiSelect,
	Pagination,
	Skeleton,
	Stat,
	StatStrip,
	Toaster,
} from "../src/index";

const rowName = (row: { name: string }) => row.name;

const emptyStates: Record<string, () => JSX.Element> = {
	Accordion: () => <Accordion type="single">{false}</Accordion>,
	AccordionItem: () => (
		<Accordion type="multiple">
			<AccordionItem value="a" trigger="">
				{false}
			</AccordionItem>
		</Accordion>
	),
	AlertDialog: () => <AlertDialog open={false} title="" />,
	AlertDialogHost: () => <AlertDialogHost />,
	Avatar: () => <Avatar name="" />,
	AvatarGroup: () => <AvatarGroup items={[]} />,
	Badge: () => <Badge>{0}</Badge>,
	Banner: () => <Banner tone="info">{false}</Banner>,
	Breadcrumb: () => <Breadcrumb items={[]} />,
	Button: () => (
		<Button variant="secondary" loading={false}>
			{false}
		</Button>
	),
	Calendar: () => <Calendar today="2026-12-14" />,
	CalendarHeatmap: () => <CalendarHeatmap label="runs" start="2026-12-01" end="2026-12-31" values={{}} />,
	Card: () => <Card>{false}</Card>,
	"Card parts": () => (
		<>
			<CardHeader>{false}</CardHeader>
			<CardTitle>{false}</CardTitle>
			<CardDescription>{false}</CardDescription>
			<CardContent>{false}</CardContent>
			<CardFooter>{false}</CardFooter>
		</>
	),
	Checkbox: () => <Checkbox aria-label="agree" checked={false} />,
	ChipInput: () => <ChipInput value={[]} onChange={noop} />,
	Clamp: () => <Clamp>{false}</Clamp>,
	CodeBlock: () => <CodeBlock code="" />,
	Collapsible: () => <Collapsible trigger="">{false}</Collapsible>,
	"Collapsible with heading": () => (
		<Collapsible trigger="more" headingLevel={3}>
			{false}
		</Collapsible>
	),
	Combobox: () => <Combobox label="repo" options={[]} value={null} onChange={noop} />,
	CommandPalette: () => (
		<>
			<CommandPalette open={false} commands={[]} onClose={noop} onRun={noop} />
			<CommandPalette open commands={[]} onClose={noop} onRun={noop} />
		</>
	),
	CommentThread: () => <CommentThread label="Discussion" items={[]} renderBody={(body: string) => <p>{body}</p>} />,
	ContextMenu: () => <ContextMenu menu={<DropdownMenu>{false}</DropdownMenu>}>{false}</ContextMenu>,
	DataTable: () => <DataTable columns={[{ key: "name", header: "name" }]} rows={[]} rowKey={rowName} />,
	"DataTable selectable": () => (
		<DataTable columns={[{ key: "name", header: "name" }]} rows={[]} rowKey={rowName} selectable empty={<b>none</b>} />
	),
	"DataTable virtual": () => (
		<DataTable
			columns={[{ key: "name", header: "name" }]}
			rows={[]}
			rowKey={rowName}
			virtual={{ height: 200, rowHeight: 36 }}
		/>
	),
	"DataTable without columns": () => <DataTable columns={[]} rows={[]} rowKey={rowName} />,
	DatePicker: () => <DatePicker label="date" value={null} today="2026-12-14" />,
	"DiffView patch": () => <DiffView patch="" label="empty patch" />,
	"DiffView pair": () => <DiffView before="" after="" label="empty pair" mode="split" />,
	Dropdown: () => (
		<Dropdown trigger={(p) => <button {...p}>open</button>}>
			<DropdownMenu>{false}</DropdownMenu>
		</Dropdown>
	),
	DropdownDivider: () => <DropdownDivider />,
	Empty: () => <Empty title="" />,
	ErrorState: () => <ErrorState title="" />,
	Fieldset: () => <Fieldset legend="">{false}</Fieldset>,
	FileDrop: () => <FileDrop onFiles={noop} />,
	HoverCard: () => (
		<HoverCard content="">
			<a href="#empty">empty</a>
		</HoverCard>
	),
	IconBookmark: () => <IconBookmark filled={false} />,
	ImpactPreview: () => <ImpactPreview label="access" removed={[]} added={[]} unchanged={[]} />,
	Input: () => <Input value="" />,
	"JsonTree null": () => <JsonTree value={null} label="null" />,
	"JsonTree object": () => <JsonTree value={{}} label="object" />,
	"JsonTree array": () => <JsonTree value={[]} label="array" />,
	Kbd: () => <Kbd>{false}</Kbd>,
	KeyValue: () => <KeyValue items={[]} />,
	KeyValueRow: () => <KeyValueRow label="status" value="" />,
	ListRow: () => <ListRow title="" />,
	ListRowGroup: () => <ListRowGroup>{false}</ListRowGroup>,
	LogViewer: () => <LogViewer lines={[]} label="log" height={100} />,
	"LogViewer selectable": () => <LogViewer lines={[]} label="log" height={100} selected={null} />,
	Meter: () => <Meter value={0} label="score" />,
	"MiniChart without series": () => <MiniChart ariaLabel="none" series={[]} />,
	"MiniChart without points": () => <MiniChart ariaLabel="none" series={[{ id: "r", label: "r", points: [] }]} />,
	Modal: () => (
		<Modal open={false} onClose={noop}>
			<ModalHeader>
				<ModalTitle>{false}</ModalTitle>
			</ModalHeader>
			<ModalBody>{false}</ModalBody>
			<ModalFooter>{false}</ModalFooter>
		</Modal>
	),
	MultiSelect: () => <MultiSelect options={[]} value={[]} onChange={noop} />,
	NavList: () => <NavList label="empty">{false}</NavList>,
	NavGroup: () => (
		<NavList label="groups">
			<NavGroup title="">{false}</NavGroup>
		</NavList>
	),
	NavItem: () => (
		<NavList label="items">
			<NavItem value="a" count={0}>
				{false}
			</NavItem>
		</NavList>
	),
	NumberInput: () => <NumberInput label="replicas" value={null} onChange={noop} />,
	OtpInput: () => <OtpInput label="code" defaultValue="" />,
	OverlapFinder: () => <OverlapFinder label="none" lanes={[]} range={haldenRange} duration={haldenDuration} />,
	PageHeader: () => <PageHeader title="" />,
	"Pagination of none": () => <Pagination page={1} pageCount={0} />,
	"Pagination of one": () => <Pagination page={1} pageCount={1} />,
	Popover: () => (
		<Popover label="details" trigger={(p) => <button {...p}>open</button>}>
			{false}
		</Popover>
	),
	Progress: () => <Progress value={0} label="deploy" />,
	ProgressRing: () => <ProgressRing value={0} label="ring" />,
	RadioGroup: () => <RadioGroup label="none" name="none" value="" options={[]} onChange={noop} />,
	Section: () => <Section title="">{false}</Section>,
	SegmentedControl: () => <SegmentedControl items={[]} value="" onChange={noop} />,
	Select: () => <Select>{false}</Select>,
	Separator: () => <Separator>{false}</Separator>,
	SettingTrace: () => (
		<SettingTrace label="" settingKey="" layers={[{ kind: "set", scope: "default", name: "", value: "" }]} />
	),
	Skeleton: () => <Skeleton />,
	Slider: () => <Slider label="size" value={0} onChange={noop} />,
	Splitter: () => <Splitter label="split" start={false} end={false} value={0} onChange={noop} />,
	Stat: () => <Stat label="runs" value={0} />,
	StatStrip: () => <StatStrip label="totals" items={[]} />,
	Status: () => <Status state="active" />,
	Stepper: () => <Stepper>{false}</Stepper>,
	Step: () => (
		<Stepper>
			<Step title="" />
		</Stepper>
	),
	Tabs: () => (
		<Tabs defaultValue="">
			<TabList>{false}</TabList>
		</Tabs>
	),
	TabPanel: () => (
		<Tabs defaultValue="a">
			<TabPanel value="b">{false}</TabPanel>
		</Tabs>
	),
	Textarea: () => <Textarea value="" />,
	Timeline: () => <Timeline items={[]} />,
	Toaster: () => <Toaster />,
	Toggle: () => <Toggle aria-label="off" checked={false} />,
	Toolbar: () => <Toolbar label="none">{false}</Toolbar>,
	ToolbarSeparator: () => <ToolbarSeparator />,
	Tooltip: () => (
		<Tooltip content="">
			<span>hover</span>
		</Tooltip>
	),
	Tree: () => <Tree nodes={[]} />,
	Waterfall: () => <Waterfall spans={[]} label="empty" />,
	"Waterfall virtual": () => <Waterfall spans={[]} label="empty" virtual={{ height: 100, rowHeight: 28 }} />,
};

const afterProblems = (root: Element): string[] =>
	[...root.querySelectorAll("button")].some((button) => button.textContent === "after")
		? []
		: ["the sibling after it is gone"];

Object.assign(
	cases,
	Object.fromEntries(
		Object.entries(emptyStates).map(([name, empty]) => [
			`empty ${name}`,
			() => (
				<div>
					{empty()}
					<Button variant="secondary">after</Button>
				</div>
			),
		]),
	),
);
Object.assign(checks, Object.fromEntries(Object.keys(emptyStates).map((name) => [`empty ${name}`, afterProblems])));
