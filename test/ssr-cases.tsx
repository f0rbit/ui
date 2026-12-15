/**
 * One minimal server render per exported component, keyed by export name.
 * `test/ssr.ts` compiles this file with `generate: "ssr"` and fails if an exported
 * component has no case here, so a new component can't skip the SSR smoke.
 */
import type { JSX } from "solid-js";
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
	DataTable,
	Dropdown,
	DropdownDivider,
	DropdownItem,
	DropdownMenu,
	Empty,
	ErrorState,
	Fieldset,
	FormField,
	IconBookmark,
	IconCalendar,
	IconChevronLeft,
	IconChevronRight,
	IconClose,
	IconExternal,
	IconMinus,
	IconMore,
	IconPlus,
	IconSearch,
	Input,
	Kbd,
	KeyValue,
	KeyValueRow,
	ListRow,
	ListRowGroup,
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
	Tooltip,
	Tree,
} from "../src/index";

const noop = () => undefined;
const DAY = 86_400_000;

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
	Collapsible: () => <Collapsible trigger="more">hidden</Collapsible>,
	Combobox: () => <Combobox label="repo" options={[{ value: "a", label: "A" }]} value={null} onChange={noop} />,
	CommandPalette: () => (
		<CommandPalette
			open={false}
			onClose={noop}
			onRun={noop}
			order="ranked"
			rank={(query, command) => (command.label.toLowerCase().includes(query.toLowerCase()) ? query.length : null)}
			commands={[
				{ id: "search", label: "Search items…" },
				{ id: "refresh", label: "Refresh", group: "Feed" },
			]}
		/>
	),
	DataTable: () => (
		<DataTable columns={[{ key: "name", header: "name" }]} rows={[{ name: "row" }]} rowKey={(row) => row.name} />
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
	FormField: () => (
		<FormField label="name">
			<Input />
		</FormField>
	),
	IconBookmark: () => <IconBookmark filled />,
	IconCalendar: () => <IconCalendar />,
	IconChevronLeft: () => <IconChevronLeft />,
	IconChevronRight: () => <IconChevronRight />,
	IconClose: () => <IconClose size={20} />,
	IconExternal: () => <IconExternal class="extra" />,
	IconMinus: () => <IconMinus />,
	IconMore: () => <IconMore />,
	IconPlus: () => <IconPlus />,
	IconSearch: () => <IconSearch size={12} />,
	Input: () => <Input placeholder="name" />,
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
	PageHeader: () => <PageHeader title="pipelines" />,
	Pagination: () => <Pagination page={2} pageCount={9} />,
	Popover: () => (
		<Popover label="details" avoidCollisions={false} trigger={(trigger) => <button {...trigger}>open</button>}>
			content
		</Popover>
	),
	Progress: () => <Progress value={62} max={100} label="deploy" />,
	ProgressRing: () => <ProgressRing value={0.4} label="progress" />,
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
		</>
	),
	Spinner: () => <Spinner />,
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
};
