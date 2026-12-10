import {
	type JSX,
	Show,
	createContext,
	createEffect,
	createSignal,
	createUniqueId,
	on,
	onCleanup,
	onMount,
	splitProps,
	useContext,
} from "solid-js";
import { Dynamic } from "solid-js/web";
import { Badge } from "./badge";
import { Chevron } from "./chevron";
import { slot } from "./slot";

export type NavListProps = {
	/** Controlled current value; when set, NavList defers to it instead of internal state */
	value?: string;
	/** Called with the selected item's value on user selection only */
	onValueChange?: (value: string) => void;
	/** Accessible name of the nav landmark — required, because an unnamed second nav is an a11y bug */
	label: string;
	children: JSX.Element;
} & Omit<JSX.HTMLAttributes<HTMLElement>, "children">;

type NavListContextValue = {
	current: () => string;
	select: (value: string) => void;
	/** Recomputes the roving tab stop once the DOM settles (a group just toggled) */
	roving: () => void;
};

const NavListContext = createContext<NavListContextValue>();

const ROVING_SELECTOR = ".nav-item, button.nav-group-title";

const rovingOrigin = (target: EventTarget | null): HTMLElement | null =>
	target instanceof Element ? target.closest<HTMLElement>(ROVING_SELECTOR) : null;

const isVisible = (el: HTMLElement) => el.closest("[hidden]") === null;

export function NavList(props: NavListProps) {
	const [local, rest] = splitProps(props, ["value", "onValueChange", "label", "class", "children"]);
	let nav_ref: HTMLElement | undefined;
	const [internal, setInternal] = createSignal("");

	/** The selection: the controlled `value` when present, otherwise internal state. */
	const current = () => local.value ?? internal();

	const select = (value: string) => {
		if (local.value === undefined) setInternal(value);
		local.onValueChange?.(value);
	};

	/** Visible roving members in DOM order: items and collapsible group headers. */
	const rovingSet = (): HTMLElement[] =>
		nav_ref ? Array.from(nav_ref.querySelectorAll<HTMLElement>(ROVING_SELECTOR)).filter(isVisible) : [];

	const retab = () => {
		if (!nav_ref) return;
		// Normalise every member (hidden ones included), so a stale stop never survives a collapse.
		const all = Array.from(nav_ref.querySelectorAll<HTMLElement>(ROVING_SELECTOR));
		const target = all.filter(isVisible).find((el) => el.dataset.navItem === current()) ?? all.filter(isVisible).at(0);
		for (const el of all) {
			el.tabIndex = el === target ? 0 : -1;
		}
	};

	// Group toggles flip `hidden` in NavGroup's render pass, which settles after this component's
	// effects — recompute on the next microtask, once the DOM is final.
	const roving = () => {
		queueMicrotask(retab);
	};

	const moveStop = (target: HTMLElement | undefined) => {
		if (!target) return;
		for (const el of rovingSet()) {
			el.tabIndex = el === target ? 0 : -1;
		}
		target.focus();
	};

	const handleKeyDown = (e: KeyboardEvent) => {
		if (e.altKey || e.ctrlKey || e.metaKey) return;
		const origin = rovingOrigin(e.target);
		if (!origin) return;
		const set = rovingSet();
		const index = set.indexOf(origin);
		if (index === -1) return;
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			e.preventDefault();
			const step = e.key === "ArrowDown" ? 1 : -1;
			const next = Math.min(set.length - 1, Math.max(0, index + step));
			if (next !== index) moveStop(set.at(next));
		} else if (e.key === "Home") {
			e.preventDefault();
			moveStop(set.at(0));
		} else if (e.key === "End") {
			e.preventDefault();
			moveStop(set.at(-1));
		} else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
			if (!(origin instanceof HTMLButtonElement) || !origin.classList.contains("nav-group-title")) return;
			const expanded = origin.getAttribute("aria-expanded") === "true";
			if ((e.key === "ArrowRight" && !expanded) || (e.key === "ArrowLeft" && expanded)) {
				e.preventDefault();
				origin.click();
			}
		}
	};

	/** What the user focused last keeps the single tab stop. */
	const handleFocusIn = (e: FocusEvent) => {
		const origin = rovingOrigin(e.target);
		if (!origin || !nav_ref?.contains(origin) || !rovingSet().includes(origin)) return;
		if (origin.tabIndex !== 0) {
			moveStop(origin);
		}
	};

	const handleClick = (e: MouseEvent) => {
		const item = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-nav-item]") : null;
		if (item?.dataset.navItem !== undefined) {
			select(item.dataset.navItem);
		}
	};

	// Drives the tab stop from one source: internal updates, the controlled `value` prop and
	// programmatic writes. Visibility doesn't change here, so it can run synchronously.
	createEffect(on(current, retab));

	onMount(() => {
		if (!nav_ref) return;
		nav_ref.addEventListener("keydown", handleKeyDown);
		nav_ref.addEventListener("focusin", handleFocusIn);
		nav_ref.addEventListener("click", handleClick);
		retab();
		onCleanup(() => {
			nav_ref?.removeEventListener("keydown", handleKeyDown);
			nav_ref?.removeEventListener("focusin", handleFocusIn);
			nav_ref?.removeEventListener("click", handleClick);
		});
	});

	const classes = () => `nav-list ${local.class ?? ""}`.trim();

	return (
		<NavListContext.Provider value={{ current, select, roving }}>
			<nav ref={(el) => (nav_ref = el)} class={classes()} aria-label={local.label} {...rest}>
				{local.children}
			</nav>
		</NavListContext.Provider>
	);
}

export type NavGroupProps = {
	title: string;
	/** Renders the title as a toggle button; default is a static label */
	collapsible?: boolean;
	/** Initial open state for collapsible groups (default true) */
	defaultOpen?: boolean;
	children: JSX.Element;
};

export function NavGroup(props: NavGroupProps) {
	const ctx = useContext(NavListContext);
	const [open, setOpen] = createSignal(props.defaultOpen ?? true);
	const groupId = createUniqueId();
	const titleId = `nav-group-title-${groupId}`;
	const bodyId = `nav-group-body-${groupId}`;

	const toggle = () => {
		setOpen(!open());
		ctx?.roving();
	};

	return (
		<div class="nav-group">
			<Show
				when={props.collapsible}
				fallback={
					<span class="nav-group-title group-label" id={titleId}>
						{props.title}
					</span>
				}
			>
				<button
					type="button"
					class="nav-group-title group-label"
					id={titleId}
					aria-expanded={open()}
					aria-controls={bodyId}
					onClick={toggle}
				>
					<span>{props.title}</span>
					<Chevron class="nav-group-chevron" expanded={open()} aria-hidden="true" />
				</button>
			</Show>
			{/* Items stay rendered while collapsed, so filtering, counts and find-in-page still work. */}
			<ul class="nav-items nav-group-items" id={bodyId} aria-labelledby={titleId} hidden={!open()}>
				{props.children}
			</ul>
		</div>
	);
}

export type NavItemProps = {
	/** The selection value this row represents */
	value: string;
	/** Renders an `<a href>` instead of a button; the link still navigates on click */
	href?: string;
	/** Leading mark (an icon), rendered in `.nav-item-leading` */
	leading?: JSX.Element;
	/** Right-aligned count, rendered as a plain Badge (the one count look) */
	count?: number | string;
	/** Additional trailing content, rendered before the count */
	trailing?: JSX.Element;
	children: JSX.Element;
} & Omit<JSX.HTMLAttributes<HTMLElement>, "children" | "title" | "ref">;

export function NavItem(props: NavItemProps) {
	const [local, rest] = splitProps(props, ["value", "href", "leading", "count", "trailing", "children", "class"]);
	const ctx = useContext(NavListContext);
	const leadingSlot = slot(() => local.leading);
	const labelSlot = slot(() => local.children);
	const trailingSlot = slot(() => local.trailing);

	const isCurrent = () => ctx?.current() === local.value;
	// SSR puts the single tab stop on the current item only; the roving normaliser owns tabindex after mount.
	const stopAtMount = ctx?.current() === local.value;

	const classes = () => ["nav-item", local.class ?? ""].filter(Boolean).join(" ");
	const ariaCurrent = () => (isCurrent() ? (local.href !== undefined ? "page" : "true") : undefined);

	return (
		<li>
			<Dynamic
				component={local.href !== undefined ? "a" : "button"}
				type={local.href !== undefined ? undefined : "button"}
				href={local.href}
				class={classes()}
				data-nav-item={local.value}
				aria-current={ariaCurrent()}
				tabIndex={stopAtMount ? 0 : undefined}
				{...rest}
			>
				<Show when={leadingSlot.filled()}>
					<span class="nav-item-leading">{leadingSlot()}</span>
				</Show>
				<span class="nav-item-label">{labelSlot()}</span>
				<Show when={trailingSlot.filled() || local.count !== undefined}>
					<span class="nav-item-trailing">
						<Show when={trailingSlot.filled()}>{trailingSlot()}</Show>
						<Show when={local.count !== undefined}>
							<Badge shape="plain" size="sm">
								{local.count}
							</Badge>
						</Show>
					</span>
				</Show>
			</Dynamic>
		</li>
	);
}
