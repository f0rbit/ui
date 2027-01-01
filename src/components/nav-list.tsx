import {
	Show,
	createContext,
	createEffect,
	createSignal,
	createUniqueId,
	omit,
	onSettled,
	untrack,
	useContext,
} from "solid-js";
import { dynamic, type JSX } from "@solidjs/web";
import { ariaBool } from "./aria";
import { Badge } from "./badge";
import { Chevron } from "./chevron";
import { focusByKey } from "./focus";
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

/** `null`, not default-less: NavGroup/NavItem can render without a NavList parent and must not throw. */
const NavListContext = createContext<NavListContextValue | null>(null);

const ROVING_SELECTOR = ".nav-item, button.nav-group-title";

const rovingOrigin = (target: EventTarget | null): HTMLElement | null =>
	target instanceof Element ? target.closest<HTMLElement>(ROVING_SELECTOR) : null;

const isVisible = (el: HTMLElement) => el.closest("[hidden]") === null;

export function NavList(props: NavListProps) {
	const rest = omit(props, "value", "onValueChange", "label", "class", "children");
	let nav_ref: HTMLElement | undefined;
	const [internal, setInternal] = createSignal("");

	/** The selection: the controlled `value` when present, otherwise internal state. */
	const current = () => props.value ?? internal();

	const select = (value: string) => {
		if (props.value === undefined) setInternal(value);
		props.onValueChange?.(value);
	};

	/** Visible roving members in DOM order: items and collapsible group headers. */
	const rovingSet = (): HTMLElement[] =>
		nav_ref ? Array.from(nav_ref.querySelectorAll<HTMLElement>(ROVING_SELECTOR)).filter(isVisible) : [];

	const retab = (current_value: string) => {
		if (!nav_ref) return;
		// Normalise every member (hidden ones included), so a stale stop never survives a collapse.
		const all = Array.from(nav_ref.querySelectorAll<HTMLElement>(ROVING_SELECTOR));
		const target =
			all.filter(isVisible).find((el) => el.dataset.navItem === current_value) ?? all.filter(isVisible).at(0);
		for (const el of all) {
			el.tabIndex = el === target ? 0 : -1;
		}
	};

	// Group toggles flip `hidden` in NavGroup's render pass, which settles after this component's
	// effects — onSettled inside the click handler defers the retab until that transition settles.
	const roving = () => {
		onSettled(() => {
			retab(current());
		});
	};

	const holdStop = (target: HTMLElement) => {
		for (const el of rovingSet()) {
			el.tabIndex = el === target ? 0 : -1;
		}
	};

	const moveStop = (target: HTMLElement | undefined) => {
		if (!target) return;
		holdStop(target);
		focusByKey(target);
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
			holdStop(origin);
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
	createEffect(
		() => current(),
		(value) => {
			retab(value);
		},
	);

	// The ref only captures (refs are unowned and run before the children are attached);
	// listeners and the initial roving tab stop go here, after the tree is settled.
	onSettled(() => {
		const nav = nav_ref;
		if (!nav) return;
		// focus (capture) + focusin (bubble): happy-dom's focus() fires no bubbling focusin;
		// real browsers fire both.
		nav.addEventListener("focus", handleFocusIn, true);
		nav.addEventListener("focusin", handleFocusIn);
		nav.addEventListener("keydown", handleKeyDown);
		nav.addEventListener("click", handleClick);
		retab(current());
		return () => {
			nav.removeEventListener("focus", handleFocusIn, true);
			nav.removeEventListener("focusin", handleFocusIn);
			nav.removeEventListener("keydown", handleKeyDown);
			nav.removeEventListener("click", handleClick);
		};
	});

	const classes = () => ["nav-list", props.class];

	return (
		<NavListContext value={{ current, select, roving }}>
			<nav ref={(el) => (nav_ref = el)} class={classes()} aria-label={props.label} {...rest}>
				{props.children}
			</nav>
		</NavListContext>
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
	const [open, setOpen] = createSignal(untrack(() => props.defaultOpen) ?? true);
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
					aria-expanded={ariaBool(open())}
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
	const rest = omit(props, "value", "href", "leading", "count", "trailing", "children", "class");
	const ctx = useContext(NavListContext);
	const leadingSlot = slot(() => props.leading);
	const labelSlot = slot(() => props.children);
	const trailingSlot = slot(() => props.trailing);

	const isCurrent = () => ctx?.current() === props.value;
	// One-time snapshot, same contract as a `default*` seed: SSR puts the single tab stop on the
	// current item only, and the imperative roving normaliser owns tabindex after mount.
	const stopAtMount = untrack(() => ctx?.current() === props.value);

	const classes = () => ["nav-item", props.class];
	const ariaCurrent = () => (isCurrent() ? (props.href !== undefined ? "page" : "true") : undefined);
	const Tag = dynamic<"button" | "a">(() => (props.href === undefined ? "button" : "a"));

	return (
		<li>
			<Tag
				type={props.href === undefined ? "button" : undefined}
				href={props.href}
				class={classes()}
				data-nav-item={props.value}
				aria-current={ariaCurrent()}
				tabindex={stopAtMount ? 0 : undefined}
				{...rest}
			>
				<Show when={leadingSlot.filled()}>
					<span class="nav-item-leading">{leadingSlot()}</span>
				</Show>
				<span class="nav-item-label">{labelSlot()}</span>
				<Show when={trailingSlot.filled() || props.count !== undefined}>
					<span class="nav-item-trailing">
						<Show when={trailingSlot.filled()}>{trailingSlot()}</Show>
						<Show when={props.count !== undefined}>
							<Badge shape="plain" size="sm">
								{props.count}
							</Badge>
						</Show>
					</span>
				</Show>
			</Tag>
		</li>
	);
}
