/**
 * Every JSX-bearing prop is read at most once — and not at all when its branch never renders. An inline JSX prop compiles to a getter that builds
 * the element on each read, so a second read (a `<Show when>` guard, a class check, a re-run) makes
 * a second copy — in a hydrating island that desynchronises the hydration keys. `test/hydration.ts`
 * proves the hydration symptom; this counts the reads directly, including across a re-render.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "@solidjs/testing-library";
import { type Component, createComponent, createSignal } from "solid-js";
import { Banner } from "./banner";
import { Breadcrumb } from "./breadcrumb";
import { DataTable } from "./data-table";
import { DropdownItem } from "./dropdown";
import { Empty } from "./empty";
import { ErrorState } from "./error-state";
import { Fieldset } from "./fieldset";
import { ListRow } from "./list-row";
import { NavItem } from "./nav-list";
import { PageHeader } from "./page-header";
import { ProgressRing } from "./progress-ring";
import { Section } from "./section";
import { SegmentedControl } from "./segmented-control";
import { Stat } from "./stat";
import { StatStrip } from "./stat-strip";
import { Step, Stepper } from "./stepper";

afterEach(cleanup);

type Counted<P> = { props: P; counts: Record<string, number> };

/** `base` plus a getter per slot that counts its reads and builds fresh JSX each time, as compiled JSX does. */
function counted<P extends object>(
	_component: Component<P>,
	base: NoInfer<P>,
	slots: { [K in keyof P]?: () => P[K] },
): Counted<P> {
	const counts: Record<string, number> = {};
	const props = { ...base };
	const builders: Partial<Record<string, () => unknown>> = slots;
	for (const [name, build] of Object.entries(builders)) {
		if (build === undefined) continue;
		counts[name] = 0;
		Object.defineProperty(props, name, {
			enumerable: true,
			get: () => {
				counts[name] = (counts[name] ?? 0) + 1;
				return build();
			},
		});
	}
	return { props, counts };
}

const once = (counts: Record<string, number>) => Object.fromEntries(Object.keys(counts).map((name) => [name, 1]));

const renderOnce = <P extends object>(component: Component<P>, { props, counts }: Counted<NoInfer<P>>) => {
	render(() => createComponent(component, props));
	expect(counts).toEqual(once(counts));
};

describe("slot props are read once", () => {
	test("ListRow, and again after `selected` changes", () => {
		const [selected, setSelected] = createSignal(false);
		const c = counted(
			ListRow,
			{
				title: "",
				onClick: () => undefined,
				get selected() {
					return selected();
				},
			},
			{
				leading: () => <i>l</i>,
				title: () => <span>title</span>,
				subtitle: () => <em>sub</em>,
				trailing: () => <b>t</b>,
			},
		);
		renderOnce(ListRow, c);
		setSelected(true);
		expect(c.counts).toEqual(once(c.counts));
	});

	test("ListRow, plain title (no href/onClick)", () => {
		renderOnce(
			ListRow,
			counted(
				ListRow,
				{ title: "" },
				{ title: () => <span>plain</span>, subtitle: () => <em>sub</em>, trailing: () => <b>t</b> },
			),
		);
	});

	test("DropdownItem shortcut", () => {
		renderOnce(
			DropdownItem,
			counted(
				DropdownItem,
				{ children: <span>palette</span> },
				{ shortcut: () => <kbd>⌘K</kbd>, children: () => <span>palette</span> },
			),
		);
	});

	test("NavItem", () => {
		renderOnce(
			NavItem,
			counted(
				NavItem,
				{ value: "a", children: <span>x</span> },
				{ leading: () => <i>l</i>, trailing: () => <b>t</b>, children: () => <span>x</span> },
			),
		);
	});

	test("Banner", () => {
		renderOnce(
			Banner,
			counted(
				Banner,
				{},
				{ title: () => <b>title</b>, children: () => <span>body</span>, actions: () => <button>go</button> },
			),
		);
	});

	test("Section, with a body: `empty` is never built", () => {
		const c = counted(
			Section,
			{},
			{
				title: () => <span>title</span>,
				description: () => <em>description</em>,
				actions: () => <button>all</button>,
				children: () => <p>body</p>,
				empty: () => <em>empty</em>,
			},
		);
		render(() => createComponent(Section, c.props));
		expect(c.counts).toEqual({ ...once(c.counts), empty: 0 });
	});

	test("Section, hidden when empty: header slots are never built", () => {
		const c = counted(
			Section,
			{ hideWhenEmpty: true },
			{ title: () => <span>title</span>, actions: () => <button>all</button>, empty: () => <em>empty</em> },
		);
		render(() => createComponent(Section, c.props));
		expect(c.counts).toEqual({ title: 0, actions: 0, empty: 0 });
	});

	test("Section, empty", () => {
		renderOnce(Section, counted(Section, {}, { title: () => <span>title</span>, empty: () => <em>empty</em> }));
	});

	test("PageHeader, each actionsAlign", () => {
		for (const actionsAlign of ["end", "center", "start"] as const) {
			renderOnce(
				PageHeader,
				counted(
					PageHeader,
					{ title: "", actionsAlign },
					{
						breadcrumb: () => <a href="/">home</a>,
						title: () => <span>title</span>,
						meta: () => <b>meta</b>,
						description: () => <em>description</em>,
						actions: () => <button>new</button>,
					},
				),
			);
			cleanup();
		}
	});

	test("Fieldset", () => {
		renderOnce(
			Fieldset,
			counted(
				Fieldset,
				{ legend: "" },
				{ legend: () => <span>legend</span>, description: () => <em>note</em>, children: () => <p>body</p> },
			),
		);
	});

	test("ProgressRing", () => {
		renderOnce(ProgressRing, counted(ProgressRing, { value: 0.5, label: "half" }, { children: () => <b>50%</b> }));
	});

	test("Empty", () => {
		renderOnce(Empty, counted(Empty, {}, { icon: () => <i>∅</i>, children: () => <button>create</button> }));
	});

	test("ErrorState", () => {
		renderOnce(
			ErrorState,
			counted(
				ErrorState,
				{ title: "" },
				{ code: () => <b>404</b>, description: () => <em>gone</em>, actions: () => <a href="/">home</a> },
			),
		);
	});

	test("Step", () => {
		const c = counted(Step, { title: "one" }, { icon: () => <i>1</i>, children: () => <p>body</p> });
		render(() => (
			<Stepper>
				<Step {...c.props} />
			</Stepper>
		));
		expect(c.counts).toEqual(once(c.counts));
	});

	test("Step, completed: `icon` is never built", () => {
		const c = counted(Step, { title: "done", status: "completed" }, { icon: () => <i>1</i> });
		render(() => (
			<Stepper>
				<Step {...c.props} />
			</Stepper>
		));
		expect(c.counts).toEqual({ icon: 0 });
	});

	test("SegmentedControl items", () => {
		renderOnce(
			SegmentedControl,
			counted(
				SegmentedControl,
				{ items: [], value: "a" },
				{
					items: () => [
						{ value: "a", label: <span>A</span>, href: "/a" },
						{ value: "b", label: <span>B</span>, href: "/b" },
					],
				},
			),
		);
	});

	test("Breadcrumb items", () => {
		renderOnce(
			Breadcrumb,
			counted(
				Breadcrumb,
				{ items: [] },
				{ items: () => [{ label: <span>home</span>, href: "/" }, { label: <span>here</span> }] },
			),
		);
	});

	test("DataTable columns and rows", () => {
		renderOnce(
			DataTable<{ name: string }>,
			counted(
				DataTable<{ name: string }>,
				{ columns: [], rows: [], rowKey: (row: { name: string }) => row.name },
				{
					columns: () => [{ key: "name", header: <span>name</span> }],
					rows: () => [{ name: "a" }, { name: "b" }],
				},
			),
		);
	});

	test("Stat delta", () => {
		renderOnce(
			Stat,
			counted(Stat, { value: 1, label: "runs" }, { delta: () => ({ value: <b>+1</b>, tone: "success" }) }),
		);
	});

	test("StatStrip items", () => {
		renderOnce(
			StatStrip,
			counted(StatStrip, {}, { items: () => [{ value: 1, label: "runs", delta: { value: <b>+1</b> } }] }),
		);
	});
});
