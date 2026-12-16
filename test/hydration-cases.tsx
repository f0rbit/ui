/**
 * Hydration cases (`test/hydration.ts`): each renders a component with JSX in every slot, so a
 * slot read twice would evaluate the caller's JSX twice and break hydration. A component that
 * takes a JSX slot belongs here.
 */
import { For, Show, type JSX } from "@solidjs/web";
import {
	Accordion,
	AccordionItem,
	Badge,
	Banner,
	Button,
	Calendar,
	Collapsible,
	ContextMenu,
	DataTable,
	DatePicker,
	Dropdown,
	DropdownItem,
	DropdownMenu,
	Empty,
	ErrorState,
	FileDrop,
	Checkbox,
	ChipInput,
	Combobox,
	Fieldset,
	IconBookmark,
	Input,
	Kbd,
	KeyValue,
	KeyValueRow,
	ListRow,
	MiniChart,
	NavGroup,
	NavItem,
	NavList,
	NumberInput,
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
	Tree,
} from "../src/index";

const noop = () => undefined;
// Counts loader runs across the async Combobox case: the loader must never run at first paint.
let async_loader_calls = 0;
const rows = [
	{ chip: "deploy", title: "deploy", sha: "abc1234", detail: "staging", count: 3 },
	{ chip: "rollback", title: "rollback", sha: "", detail: "production", count: 0 },
];

const letters = ["a", "b", "c"];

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
};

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
	DataTable: (root) => {
		const cell = [...root.querySelectorAll("td")].find((el) => el.textContent === "row");
		return cell ? [] : ["data-table cell lost on hydration"];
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
};
