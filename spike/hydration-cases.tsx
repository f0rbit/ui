/**
 * Hydration cases for the Phase 0 representatives (`--entry spike/entry.tsx
 * --cases spike/hydration-cases.tsx`): each renders a component with JSX in
 * every slot, so a slot read twice would evaluate the caller's JSX twice and
 * break hydration. Copied verbatim from test/hydration-cases.tsx (with the
 * DataTable slot swapped out — it is not a representative); imports the spike
 * barrel, not src/index. Merges back into test/hydration-cases.tsx in task 1.5.
 *
 * The open Modal has no case here on purpose: it renders nothing on the server
 * (the portalled content is server-skipped), and the runner fails on empty
 * markup — same shape as test/hydration-cases.tsx.
 */
import { For, Show, type JSX } from "@solidjs/web";
import {
	Button,
	Checkbox,
	Input,
	Popover,
	Section,
	Select,
	Tab,
	TabList,
	TabPanel,
	Tabs,
	Textarea,
	Toolbar,
	ToolbarSeparator,
} from "./entry";

const noop = () => undefined;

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
			<For each={["a", "b", "c"]}>{(letter) => <option value={letter}>{letter}</option>}</For>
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
	Input: () => <Input value="typed" onInput={noop} />,
	Checkbox: () => <Checkbox label="on" checked onChange={noop} />,
	"Popover (closed, avoidCollisions false)": () => (
		<Popover label="filters" avoidCollisions={false} trigger={(trigger) => <button {...trigger}>filters</button>}>
			<span>content</span>
		</Popover>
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
				<span>row</span>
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
	"Section (body, empty unused)": () => (
		<Section title={<span>runs</span>} empty={<em>nothing yet</em>}>
			<span>row</span>
		</Section>
	),
	"Section (hidden when empty, slots unused)": () => (
		<div>
			<Section
				hideWhenEmpty
				title={<em>runs</em>}
				actions={
					<Button variant="ghost" size="sm">
						all
					</Button>
				}
				empty={<em>nothing</em>}
			/>
			<span>after</span>
		</div>
	),
	"Toolbar (with pressed button)": () => (
		<Toolbar label="Format">
			<Button variant="ghost" pressed>
				bold
			</Button>
			<ToolbarSeparator />
			<Button variant="secondary" disabled>
				two
			</Button>
		</Toolbar>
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

/** Assertions on the parsed server markup and on the hydrated DOM. */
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
	"Toolbar (with pressed button)": (root) => {
		const bold = [...root.querySelectorAll("button")].find((el) => el.textContent === "bold");
		if (!bold) return ["missing bold button"];
		return [
			bold.getAttribute("aria-pressed") === "true" ? "" : "aria-pressed lost on the bold button",
			root.querySelector('[role="toolbar"]')?.textContent.includes("two") ? "" : "toolbar content lost",
		].filter(Boolean);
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
