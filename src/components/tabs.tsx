import {
	type JSX,
	splitProps,
	onMount,
	onCleanup,
	createSignal,
	createContext,
	useContext,
	createEffect,
	on,
} from "solid-js";
import { Dynamic } from "solid-js/web";
import { nearestScrollLeft, type TabOverflowEdges, overflowEdges } from "./tab-list-scroll";

/**
 * A tab container component that manages tab selection and panel visibility.
 *
 * Uses DOM-based discovery via data attributes, making it compatible with
 * Astro's island architecture where each child component hydrates independently.
 *
 * @example Basic usage in SolidJS
 * ```tsx
 * <Tabs defaultValue="tab1">
 *   <TabList>
 *     <Tab value="tab1">First Tab</Tab>
 *     <Tab value="tab2">Second Tab</Tab>
 *   </TabList>
 *   <TabPanel value="tab1">First panel content</TabPanel>
 *   <TabPanel value="tab2">Second panel content</TabPanel>
 * </Tabs>
 * ```
 *
 * @example Usage in Astro MDX (each component needs client:load)
 * ```mdx
 * <Tabs defaultValue="tab1" client:load>
 *   <TabList client:load>
 *     <Tab value="tab1" client:load>First Tab</Tab>
 *     <Tab value="tab2" client:load>Second Tab</Tab>
 *   </TabList>
 *   <TabPanel value="tab1" client:load>First panel content</TabPanel>
 *   <TabPanel value="tab2" client:load>Second panel content</TabPanel>
 * </Tabs>
 * ```
 *
 * @example Creating a wrapper to avoid multiple client:load directives
 * ```tsx
 * // MyTabs.tsx - your custom wrapper
 * import { Tabs, TabList, Tab, TabPanel } from '@f0rbit/ui';
 *
 * export function MyTabs() {
 *   return (
 *     <Tabs defaultValue="tab1">
 *       <TabList>
 *         <Tab value="tab1">First</Tab>
 *         <Tab value="tab2">Second</Tab>
 *       </TabList>
 *       <TabPanel value="tab1">Content 1</TabPanel>
 *       <TabPanel value="tab2">Content 2</TabPanel>
 *     </Tabs>
 *   );
 * }
 *
 * // Then in Astro: <MyTabs client:load />
 * ```
 */
export type TabsProps = {
	/** The value of the initially selected tab (uncontrolled mode) */
	defaultValue?: string;
	/** Controlled value; when set, Tabs defers to it instead of internal state */
	value?: string;
	/** Called with the selected tab's value on user selection only (clicks and arrow keys) */
	onValueChange?: (value: string) => void;
	children: JSX.Element;
} & JSX.HTMLAttributes<HTMLDivElement>;

type TabsContextValue = { active: () => string };

/**
 * Optional: present when Tab/TabPanel render inside a Tabs in the same Solid tree, so the
 * selected state is right in the SSR markup. Astro islands hydrate separately and have no
 * context; for them the DOM discovery in Tabs is the only writer.
 */
const TabsContext = createContext<TabsContextValue>();

const TAB_SELECTOR = "[data-tab-value]";

const tabOf = (target: EventTarget | null): HTMLElement | null =>
	target instanceof Element ? target.closest<HTMLElement>(TAB_SELECTOR) : null;

const targetIndex = (key: string, index: number, count: number): number | null => {
	if (key === "ArrowRight") return (index + 1) % count;
	if (key === "ArrowLeft") return (index - 1 + count) % count;
	if (key === "Home") return 0;
	if (key === "End") return count - 1;
	return null;
};

/** Scroll the tab's owning tablist just enough to show it; never scrollIntoView, which moves the page. */
const scrollTabIntoView = (tab: HTMLElement) => {
	const list = tab.closest<HTMLElement>('[role="tablist"]');
	if (!list) return;
	list.scrollLeft = nearestScrollLeft({
		start: tab.offsetLeft,
		size: tab.offsetWidth,
		scroll_left: list.scrollLeft,
		viewport: list.clientWidth,
	});
};

export function Tabs(props: TabsProps) {
	const [local, rest] = splitProps(props, ["defaultValue", "value", "onValueChange", "children", "class"]);
	let container_ref: HTMLDivElement | undefined;
	const [internalTab, setInternalTab] = createSignal(local.defaultValue ?? "");

	/** The selection: the controlled `value` when present, otherwise internal state. */
	const active = () => local.value ?? internalTab();

	const updateTabs = (value: string) => {
		if (!container_ref) return;

		const tabs = container_ref.querySelectorAll<HTMLElement>(TAB_SELECTOR);
		tabs.forEach((tab) => {
			const isActive = tab.dataset.tabValue === value;
			tab.setAttribute("aria-selected", String(isActive));
			tab.setAttribute("tabindex", isActive ? "0" : "-1");
			tab.classList.toggle("active", isActive);
			if (isActive) scrollTabIntoView(tab);
		});

		const panels = container_ref.querySelectorAll<HTMLDivElement>("[data-panel-value]");
		panels.forEach((panel) => {
			const isActive = panel.dataset.panelValue === value;
			panel.hidden = !isActive;
		});
	};

	const select = (value: string) => {
		if (local.value === undefined) setInternalTab(value);
		local.onValueChange?.(value);
	};

	// Drives every selection change from one source: internal updates, the controlled
	// `value` prop and programmatic writes. User events go through `select`, so they
	// never emit from here.
	createEffect(on(active, updateTabs));

	const initializeTabs = () => {
		if (!container_ref) return;

		// Controlled: the DOM must agree with `value`, never with discovery.
		if (local.value !== undefined) {
			if (local.value) updateTabs(local.value);
			return;
		}

		let value = internalTab();
		if (!value) {
			const firstTab = container_ref.querySelector<HTMLElement>(TAB_SELECTOR);
			value = firstTab?.dataset.tabValue ?? "";
			if (value) setInternalTab(value);
		}

		if (value) updateTabs(value);
	};

	/** Tabs that share the focused tab's tablist, in DOM order. */
	const siblingsOf = (tab: HTMLElement): HTMLElement[] => {
		const list = tab.closest('[role="tablist"]') ?? container_ref;
		return list ? Array.from(list.querySelectorAll<HTMLElement>(TAB_SELECTOR)) : [];
	};

	const handleKeyDown = (e: KeyboardEvent) => {
		const tab = tabOf(e.target);
		if (!tab) return;
		const tabs = siblingsOf(tab);
		const nextIndex = targetIndex(e.key, tabs.indexOf(tab), tabs.length);
		if (nextIndex === null) return;
		const next = tabs[nextIndex];
		e.preventDefault();
		// Link tabs activate by navigating (Enter), so arrows only move focus between them.
		if (next.tagName !== "A" && next.dataset.tabValue) select(next.dataset.tabValue);
		else
			tabs.forEach((t) => {
				t.setAttribute("tabindex", t === next ? "0" : "-1");
			});
		next.focus();
	};

	onMount(() => {
		if (!container_ref) return;

		// Use event delegation for clicks - handles dynamically added children
		container_ref.addEventListener("click", (e) => {
			const value = tabOf(e.target)?.dataset.tabValue;
			if (value) select(value);
		});
		container_ref.addEventListener("keydown", handleKeyDown);

		// Initialize with any children already present
		initializeTabs();

		// Watch for new children being added (e.g., Astro islands hydrating)
		const observer = new MutationObserver(() => {
			initializeTabs();
		});

		observer.observe(container_ref, {
			childList: true,
			subtree: true,
		});

		onCleanup(() => {
			observer.disconnect();
		});
	});

	const classes = () => `tabs ${local.class ?? ""}`.trim();

	return (
		<TabsContext.Provider value={{ active }}>
			<div ref={(el) => (container_ref = el)} class={classes()} data-default-value={local.defaultValue} {...rest}>
				{local.children}
			</div>
		</TabsContext.Provider>
	);
}

/**
 * Container for Tab buttons. Provides the tablist role for accessibility.
 *
 * In Astro, requires `client:load` directive.
 */
export type TabListProps = {
	children: JSX.Element;
} & JSX.HTMLAttributes<HTMLDivElement>;

export function TabList(props: TabListProps) {
	const [local, rest] = splitProps(props, ["children", "class"]);
	let list_ref: HTMLDivElement | undefined;
	const [edges, setEdges] = createSignal<TabOverflowEdges | undefined>(undefined);
	const classes = () => `tab-list ${local.class ?? ""}`.trim();

	const measure = () => {
		if (!list_ref) return;
		setEdges(
			overflowEdges({
				scroll_left: list_ref.scrollLeft,
				scroll_width: list_ref.scrollWidth,
				client_width: list_ref.clientWidth,
			}),
		);
	};

	onMount(() => {
		if (!list_ref) return;
		list_ref.addEventListener("scroll", measure, { passive: true });
		if (typeof ResizeObserver !== "undefined") {
			const observer = new ResizeObserver(measure);
			observer.observe(list_ref);
			onCleanup(() => {
				observer.disconnect();
			});
		}
		onCleanup(() => list_ref?.removeEventListener("scroll", measure));
		measure();
	});

	return (
		<div ref={(el) => (list_ref = el)} class={classes()} role="tablist" data-overflow={edges()} {...rest}>
			{local.children}
		</div>
	);
}

/**
 * A tab that switches the active panel when clicked. Arrow keys, Home and End move
 * between tabs (roving tabindex).
 *
 * The `value` prop must match a corresponding `TabPanel` value. With `href` it renders
 * an `<a>` instead of a `<button>` — link tabs for server-rendered navigation, where each
 * tab is its own page and `defaultValue` marks the current one.
 * In Astro, requires `client:load` directive.
 */
export type TabProps = {
	/** Unique identifier that links this tab to its panel */
	value: string;
	/** Render a link tab (`<a href>`) instead of a button */
	href?: string;
	disabled?: boolean;
	children: JSX.Element;
} & Omit<JSX.HTMLAttributes<HTMLElement>, "ref">;

export function Tab(props: TabProps) {
	const [local, rest] = splitProps(props, ["value", "children", "class", "href", "disabled"]);
	const ctx = useContext(TabsContext);
	const isActive = () => ctx?.active() === local.value;
	const classes = () => ["tab", isActive() ? "active" : "", local.class ?? ""].filter(Boolean).join(" ");

	return (
		<Dynamic
			component={local.href === undefined ? "button" : "a"}
			type={local.href === undefined ? "button" : undefined}
			href={local.href}
			disabled={local.href === undefined ? local.disabled : undefined}
			aria-disabled={local.href !== undefined && local.disabled ? true : undefined}
			role="tab"
			aria-selected={isActive()}
			tabIndex={isActive() ? 0 : -1}
			class={classes()}
			data-tab-value={local.value}
			{...rest}
		>
			{local.children}
		</Dynamic>
	);
}

/**
 * Content panel that is shown when its corresponding Tab is active.
 *
 * The `value` prop must match a corresponding `Tab` value.
 * Panels are hidden by default and shown when their tab is selected.
 * In Astro, requires `client:load` directive.
 */
export type TabPanelProps = {
	/** Unique identifier that links this panel to its tab */
	value: string;
	children: JSX.Element;
} & JSX.HTMLAttributes<HTMLDivElement>;

export function TabPanel(props: TabPanelProps) {
	const [local, rest] = splitProps(props, ["value", "children", "class"]);
	const ctx = useContext(TabsContext);
	const classes = () => `tab-panel ${local.class ?? ""}`.trim();

	return (
		<div
			class={classes()}
			role="tabpanel"
			data-panel-value={local.value}
			hidden={ctx?.active() !== local.value}
			{...rest}
		>
			{local.children}
		</div>
	);
}
