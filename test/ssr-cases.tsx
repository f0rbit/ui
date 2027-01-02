/**
 * One minimal server render per exported component, keyed by export name.
 * `test/ssr.ts` compiles this file with `generate: "ssr"` and fails if an exported
 * component has no case here, so a new component can't skip the SSR smoke.
 */
import type { JSX } from "@solidjs/web";
import {
	Accordion,
	AccordionItem,
	AlertDialog,
	AlertDialogHost,
	Avatar,
	AvatarGroup,
	Badge,
	Banner,
	Breadcrumb,
	Button,
	Calendar,
	CalendarHeatmap,
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
	Checkbox,
	Chevron,
	ChipInput,
	Clamp,
	CodeBlock,
	Collapsible,
	Combobox,
	CommandPalette,
	ContextMenu,
	DataTable,
	DatePicker,
	DiffView,
	Dropdown,
	DropdownDivider,
	DropdownItem,
	DropdownMenu,
	Empty,
	ErrorState,
	Fieldset,
	FileDrop,
	FormField,
	HoverCard,
	IconArrowBigUp,
	IconArrowDown,
	IconArrowLeft,
	IconArrowLeftRight,
	IconArrowRight,
	IconArrowUp,
	IconArrowUpRight,
	IconCommand,
	IconCornerDownLeft,
	IconFolder,
	IconInfo,
	IconPencil,
	IconTrash,
	IconTriangleAlert,
	IconBookmark,
	IconCalendar,
	IconCheck,
	IconChevronLeft,
	IconChevronRight,
	IconClose,
	IconCopy,
	IconExternal,
	IconLink,
	IconMinus,
	IconMoon,
	IconMore,
	IconPlus,
	IconSearch,
	ImpactPreview,
	Input,
	JsonTree,
	Kbd,
	KeyValue,
	KeyValueRow,
	ListRow,
	ListRowGroup,
	LogViewer,
	Meter,
	MiniChart,
	Modal,
	ModalBody,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	MultiSelect,
	NavGroup,
	NavItem,
	NavList,
	NumberInput,
	OverlapFinder,
	OtpInput,
	PageHeader,
	Pagination,
	Popover,
	Progress,
	ProgressRing,
	RadioGroup,
	Section,
	SegmentedControl,
	Select,
	Separator,
	Skeleton,
	Slider,
	Spinner,
	Splitter,
	Stat,
	StatStrip,
	Status,
	Step,
	Stepper,
	Tab,
	TabList,
	TabPanel,
	Tabs,
	Textarea,
	Timeline,
	Toaster,
	Toggle,
	Toolbar,
	ToolbarSeparator,
	Tooltip,
	Tree,
	Waterfall,
	type WaterfallSpan,
	SettingTrace,
} from "../src/index";
import { haldenDuration, haldenLanes, haldenRange } from "../docs/src/components/demos/overlap-fixture";

const noop = () => undefined;
const DAY = 86_400_000;

const waterfallSpans = (): WaterfallSpan[] => [
	{
		id: "root",
		label: "POST /runs",
		start: 0,
		duration: 920,
		children: [
			{ id: "grants", label: "grants.check", start: 12, duration: 64 },
			{ id: "vault", label: "vault.messages", start: 400, duration: 470, tone: "error" },
		],
	},
];

/** The plan's run fixture: a staged pipeline rollout, as plain data. */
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

export const cases: Partial<Record<string, () => JSX.Element>> = {
	Accordion: () => (
		<Accordion type="single" defaultValue="a">
			<AccordionItem value="a" trigger="Item A">
				Content A
			</AccordionItem>
			<AccordionItem value="b" trigger="Item B">
				Content B
			</AccordionItem>
		</Accordion>
	),
	AccordionItem: () => (
		<AccordionItem value="a" trigger="Item A">
			Content A
		</AccordionItem>
	),
	AlertDialog: () => <AlertDialog open={false} title="Delete item?" description="This cannot be undone." />,
	AlertDialogHost: () => <AlertDialogHost />,
	Avatar: () => <Avatar name="Ada Lovelace" />,
	AvatarGroup: () => <AvatarGroup items={[{ name: "Ada" }, { name: "Grace" }]} />,
	Badge: () => (
		<>
			<Badge variant="success">ok</Badge>
			<Badge shape="plain">12</Badge>
		</>
	),
	Banner: () => (
		<Banner tone="warning" title="CI never reported back">
			Check the workflow run.
		</Banner>
	),
	Breadcrumb: () => <Breadcrumb items={[{ label: "home", href: "/" }, { label: "here" }]} />,
	Button: () => (
		<>
			<Button variant="primary">save</Button>
			<Button variant="ghost" pressed>
				unread only
			</Button>
			<Button variant="secondary" pressed={false} tone="error">
				mute
			</Button>
		</>
	),
	Calendar: () => <Calendar value="2026-12-18" today="2026-12-14" />,
	CalendarHeatmap: () => (
		<CalendarHeatmap label="runs" start="2026-12-01" end="2026-12-31" values={{ "2026-12-03": 12, "2026-12-17": 2 }} />
	),
	Card: () => <Card>body</Card>,
	CardContent: () => <CardContent>content</CardContent>,
	CardDescription: () => <CardDescription>description</CardDescription>,
	CardFooter: () => <CardFooter>footer</CardFooter>,
	CardHeader: () => <CardHeader>header</CardHeader>,
	CardTitle: () => <CardTitle>title</CardTitle>,
	Checkbox: () => <Checkbox label="agree" />,
	Chevron: () => <Chevron />,
	ChipInput: () => <ChipInput value={["a"]} onChange={noop} />,
	Clamp: () => <Clamp>long text</Clamp>,
	CodeBlock: () => <CodeBlock code="bun run gate" />,
	ContextMenu: () => (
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
	Collapsible: () => <Collapsible trigger="more">hidden</Collapsible>,
	Combobox: () => (
		<>
			<Combobox label="repo" options={[{ value: "a", label: "A" }]} value={null} onChange={noop} />
			<Combobox label="repo" options={[{ value: "a", label: "A" }]} value={null} onChange={noop} hideLabel />
		</>
	),
	CommandPalette: () => (
		<>
			<CommandPalette
				open={false}
				onClose={noop}
				onRun={noop}
				order="ranked"
				rank={(query, command) => (command.label.toLowerCase().includes(query.toLowerCase()) ? query.length : null)}
				commands={[
					{ id: "search", label: "Search items…" },
					{ id: "refresh", label: "Refresh", group: "Feed", description: "All sources" },
				]}
			/>
			<CommandPalette
				open
				onClose={noop}
				onRun={noop}
				commands={[]}
				queryAction={{ command: (query) => ({ id: "docs-search", label: `Search for ${query}` }), onRun: noop }}
			/>
		</>
	),
	DataTable: () => (
		<DataTable columns={[{ key: "name", header: "name" }]} rows={[{ name: "row" }]} rowKey={(row) => row.name} />
	),
	DatePicker: () => (
		<>
			<DatePicker label="release date" value="2026-12-18" today="2026-12-14" />
			<DatePicker label="release date" value="2026-12-18" today="2026-12-14" hideLabel />
		</>
	),
	Dropdown: () => (
		<Dropdown trigger={(p) => <button {...p}>open</button>}>
			<DropdownMenu>
				<DropdownItem>one</DropdownItem>
				<DropdownDivider />
			</DropdownMenu>
		</Dropdown>
	),
	DropdownDivider: () => <DropdownDivider />,
	DropdownItem: () => <DropdownItem>item</DropdownItem>,
	DropdownMenu: () => (
		<Dropdown trigger={(p) => <button {...p}>open</button>}>
			<DropdownMenu>
				<DropdownItem>item</DropdownItem>
			</DropdownMenu>
		</Dropdown>
	),
	Empty: () => <Empty title="nothing here" />,
	ErrorState: () => <ErrorState code="404" title="page not found" />,
	Fieldset: () => <Fieldset legend="group">fields</Fieldset>,
	FileDrop: () => <FileDrop onFiles={noop} accept=".csv" hint="or drop .csv here · up to 10 MB" />,
	FormField: () => (
		<FormField label="name">
			<Input />
		</FormField>
	),
	IconArrowBigUp: () => <IconArrowBigUp />,
	IconArrowDown: () => <IconArrowDown />,
	IconArrowLeft: () => <IconArrowLeft />,
	IconArrowLeftRight: () => <IconArrowLeftRight />,
	IconArrowRight: () => <IconArrowRight />,
	IconArrowUpRight: () => <IconArrowUpRight />,
	IconCommand: () => <IconCommand label="Command" />,
	IconCornerDownLeft: () => <IconCornerDownLeft />,
	IconFolder: () => <IconFolder />,
	IconInfo: () => <IconInfo />,
	IconPencil: () => <IconPencil />,
	IconTrash: () => <IconTrash />,
	IconTriangleAlert: () => <IconTriangleAlert />,
	IconArrowUp: () => <IconArrowUp size={12} />,
	IconBookmark: () => <IconBookmark filled />,
	IconCalendar: () => <IconCalendar />,
	IconCheck: () => <IconCheck />,
	IconChevronLeft: () => <IconChevronLeft />,
	IconChevronRight: () => <IconChevronRight />,
	IconClose: () => <IconClose size={20} />,
	IconCopy: () => <IconCopy class="extra" />,
	IconExternal: () => <IconExternal class="extra" />,
	IconLink: () => <IconLink />,
	IconMinus: () => <IconMinus />,
	IconMore: () => <IconMore />,
	IconPlus: () => <IconPlus />,
	IconSearch: () => <IconSearch size={12} />,
	Input: () => <Input placeholder="name" />,
	JsonTree: () => <JsonTree value={RUN} label="run" />,
	Kbd: () => <Kbd>⌘K</Kbd>,
	KeyValue: () => <KeyValue items={[{ label: "status", value: "ok" }]} />,
	KeyValueRow: () => <KeyValueRow label="status" value="ok" />,
	ListRow: () => (
		<>
			<ListRow title="row" />
			<ListRow
				title="A long title that will not fit on one line and clamps instead"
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
		</>
	),
	ListRowGroup: () => (
		<ListRowGroup>
			<ListRow title="one" />
			<ListRow title="two" />
		</ListRowGroup>
	),
	LogViewer: () => <LogViewer lines={logLines(20)} label="run log" height={120} rowHeight={20} />,
	DiffView: () => <DiffView patch={diffPatch} label="pipeline.ts diff" fileName="pipeline.ts" />,
	Meter: () => <Meter value={84} min={0} max={100} low={50} high={80} optimum={80} label="score" />,
	MiniChart: () => (
		<MiniChart
			ariaLabel="requests"
			series={[{ id: "r", label: "requests", points: [1, 2, 3].map((y, i) => ({ x: i * DAY, y })) }]}
		/>
	),
	Modal: () => (
		<>
			<Modal open onClose={noop}>
				<ModalHeader>
					<ModalTitle>title</ModalTitle>
				</ModalHeader>
				<ModalBody>body</ModalBody>
				<ModalFooter>footer</ModalFooter>
			</Modal>
			<Modal open={false} placement="sheet" onClose={noop}>
				<ModalBody>sheet body</ModalBody>
			</Modal>
			<Modal open={false} placement="full" onClose={noop}>
				<ModalBody>full body</ModalBody>
			</Modal>
		</>
	),
	ModalBody: () => <ModalBody>body</ModalBody>,
	ModalFooter: () => <ModalFooter>footer</ModalFooter>,
	ModalHeader: () => <ModalHeader>header</ModalHeader>,
	ModalTitle: () => <ModalTitle>title</ModalTitle>,
	MultiSelect: () => <MultiSelect options={[{ value: "a", label: "A" }]} value={["a"]} onChange={noop} />,
	NavList: () => (
		<NavList label="docs" value="hacker-news">
			<NavItem value="inbox" count={12}>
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
	NavGroup: () => (
		<NavList label="groups">
			<NavGroup title="Projects" collapsible>
				<NavItem value="atlas">Atlas</NavItem>
			</NavGroup>
		</NavList>
	),
	NavItem: () => (
		<NavList label="items" value="inbox">
			<NavItem value="inbox" href="#inbox" count={12} leading={<span>▣</span>}>
				Inbox
			</NavItem>
		</NavList>
	),
	NumberInput: () => (
		<>
			<NumberInput label="replicas" min={0} max={12} value={4} onChange={noop} />
			<NumberInput label="replicas" min={0} max={12} value={4} onChange={noop} hideLabel />
		</>
	),
	PageHeader: () => <PageHeader title="pipelines" />,
	Pagination: () => <Pagination page={2} pageCount={9} />,
	Popover: () => (
		<Popover label="details" avoidCollisions={false} trigger={(trigger) => <button {...trigger}>open</button>}>
			content
		</Popover>
	),
	Progress: () => (
		<>
			<Progress value={62} max={100} label="deploy" />
			<Progress value={0.5} label="quota" hideLabel />
			<Meter value={38} min={0} max={50} label="disk" />
		</>
	),
	ProgressRing: () => <ProgressRing value={0.4} label="progress" />,
	RadioGroup: () => (
		<>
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
			<RadioGroup
				label="Rollout"
				name="rollout-hidden"
				value="onebox"
				onChange={noop}
				hideLabel
				options={[{ value: "onebox", label: "Onebox" }]}
			/>
		</>
	),
	Section: () => <Section title="section">body</Section>,
	SegmentedControl: () => (
		<SegmentedControl items={[{ value: "a" }, { value: "b", count: 2 }]} value="a" onChange={noop} />
	),
	Select: () => (
		<Select>
			<option>one</option>
		</Select>
	),
	Separator: () => (
		<div class="stack stack-sm">
			<Separator />
			<Separator orientation="vertical" />
			<Separator decorative={false}>or</Separator>
		</div>
	),
	Skeleton: () => <Skeleton />,
	Slider: () => (
		<>
			<Slider label="deploy size" value={40} onChange={noop} />
			<Slider label="price" range min={0} max={100} minGap={10} value={[20, 70]} onChange={noop} />
			<Slider label="deploy size" value={40} hideLabel onChange={noop} />
		</>
	),
	Spinner: () => <Spinner />,
	Splitter: () => (
		<Splitter label="editor" start={<div>left pane</div>} end={<div>right pane</div>} value={40} onChange={noop} />
	),
	Stat: () => <Stat label="runs" value="12" />,
	StatStrip: () => (
		<StatStrip
			label="totals"
			items={[
				{ label: "runs", value: "12", delta: { value: "+2", tone: "success", direction: "up" } },
				{ label: "failed", value: "1" },
			]}
		/>
	),
	Status: () => (
		<>
			<Status state="active" />
			<Status state="pending" variant="dot" />
		</>
	),
	Step: () => (
		<Stepper>
			<Step title="one" />
		</Stepper>
	),
	Stepper: () => (
		<Stepper>
			<Step title="one" status="completed" />
			<Step title="two" status="current" />
		</Stepper>
	),
	Tab: () => (
		<Tabs defaultValue="a">
			<TabList>
				<Tab value="a">a</Tab>
			</TabList>
		</Tabs>
	),
	TabList: () => (
		<Tabs defaultValue="a">
			<TabList>
				<Tab value="a">a</Tab>
			</TabList>
		</Tabs>
	),
	TabPanel: () => (
		<Tabs defaultValue="a">
			<TabPanel value="a">panel</TabPanel>
		</Tabs>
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
	Textarea: () => <Textarea />,
	Timeline: () => <Timeline items={[{ id: 1, title: "deployed", tone: "success", meta: "2m" }]} />,
	Toaster: () => <Toaster />,
	Toggle: () => <Toggle label="on" />,
	Toolbar: () => (
		<Toolbar label="Format">
			<Button variant="secondary">one</Button>
			<ToolbarSeparator />
			<Button variant="secondary" disabled>
				two
			</Button>
		</Toolbar>
	),
	ToolbarSeparator: () => (
		<Toolbar label="Sep">
			<button type="button">one</button>
			<ToolbarSeparator />
		</Toolbar>
	),
	Tooltip: () => (
		<Tooltip content="hint">
			<span>hover</span>
		</Tooltip>
	),
	Tree: () => (
		<Tree
			nodes={[{ id: "1", label: "root", data: "root body", children: [{ id: "2", label: "leaf", data: "leaf body" }] }]}
			defaultExpanded={["1"]}
			renderBody={(node) => <p>body for {node.data}</p>}
		/>
	),
	Waterfall: () => <Waterfall spans={waterfallSpans()} label="run trace" />,
	// OverlapFinder (1.3.0)
	IconMoon: () => <IconMoon />,
	OverlapFinder: () => (
		<OverlapFinder
			label="Billing API access review"
			lanes={haldenLanes}
			range={haldenRange}
			duration={haldenDuration}
			actions={<button type="button">Propose</button>}
		/>
	),
	// [anchor: impact-preview]
	ImpactPreview: () => (
		<ImpactPreview
			label="access · billing-api"
			removed={[{ id: "kai", name: "Kai Brennan", role: "guest" }]}
			added={["Aiko", "Ben", "Chloé", "Dev", "Elif"].map((name) => ({ id: name, name, role: "developer" }))}
			unchanged={[{ id: "priya", name: "Priya Raman" }]}
			addedVisible={3}
		/>
	),
	// SettingTrace (1.3.0)
	SettingTrace: () => (
		<SettingTrace
			label="Required approvals"
			settingKey="deploy.approvals.required"
			layers={[
				{ kind: "set", scope: "default", name: "Built-in", value: 1 },
				{ kind: "set", scope: "team", name: "Platform", value: 3, setBy: "priya" },
				{ kind: "inherit", scope: "project", name: "billing-api" },
			]}
		/>
	),
	// OtpInput (1.3.0)
	OtpInput: () => (
		<>
			<OtpInput label="Verification code" defaultValue="4829" />
			<OtpInput label="Verification code" hideLabel value="123456" error aria-describedby="otp-error" />
			<OtpInput label="PIN" groups={[4]} charset="alphanumeric" defaultValue="a1b2" />
		</>
	),
	HoverCard: () => (
		<HoverCard content="Priya Raman · Platform lead">
			<a href="#priya">@priya</a>
		</HoverCard>
	),
};

// --- CommentThread (1.4.0): appended as one self-contained block ---
import { CommentThread, type CommentItem, type DeletedComment, type LiveComment } from "../src/index";

const commentTime = (): LiveComment<string>["time"] => ({ text: "2h ago", iso: "2026-12-26T10:00:00Z" });
const commentLive = (
	id: string,
	author: string,
	body: string,
	replies?: readonly CommentItem<string>[],
): LiveComment<string> => ({
	id,
	author,
	time: commentTime(),
	body,
	replies,
});
const commentDeleted = (id: string, replies?: readonly CommentItem<string>[]): DeletedComment<string> => ({
	id,
	deleted: true,
	replies,
});

/** Five levels, a later sibling and a deleted parent, as plain data. */
const commentThreadFixture = (): CommentItem<string>[] => [
	commentLive("c-maya", "Maya Chen", "Can the same person hold two seats?", [
		commentLive("c-tom", "Tom Ellis", "Yes, on a single booking.", [
			commentLive("c-ana", "Ana Díaz", "What if only one seat is paid for?", [
				commentLive("c-tom-2", "Tom Ellis", "The unpaid seat goes back on sale.", [
					commentLive("c-alexandra", "Alexandra van den Berg", "I found that event in the log."),
				]),
			]),
		]),
		commentLive("c-sam", "Sam Patel", "We hit this on mobile too."),
	]),
	commentDeleted("c-gone", [commentLive("c-reply", "Ana Díaz", "Both replies were reachable.")]),
];

const noopBody = (body: string) => <p>{body}</p>;

Object.assign(cases, {
	CommentThread: () => (
		<div>
			<CommentThread
				label="Alterations fitting"
				items={commentThreadFixture()}
				renderBody={noopBody}
				onReply={noop}
				onDelete={noop}
				defaultCollapsed={["c-ana"]}
			/>
			<CommentThread
				label="Discussion"
				collapse="comment"
				items={[
					{ ...commentLive("d-ask", "Priya Raman", "A question."), time: { ...commentTime(), href: "#d-ask" } },
					...commentThreadFixture(),
				]}
				renderBody={noopBody}
				defaultCollapsed={["d-ask", "c-ana", "c-gone"]}
			/>
		</div>
	),
});
