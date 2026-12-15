import { type JSX, splitProps, createSignal, createMemo, createContext, useContext } from "solid-js";
import { Collapsible, type CollapsibleHeadingLevel } from "./collapsible";

export type AccordionHeadingLevel = CollapsibleHeadingLevel;

type AccordionBase = {
	children: JSX.Element;
	/** Heading level wrapping every item's trigger (APG: the button lives in a heading). Default: 3 */
	headingLevel?: AccordionHeadingLevel;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "ref">;

export type AccordionSingleProps = AccordionBase & {
	type: "single";
	/** Controlled value: the open item, or `null` for all closed */
	value?: string | null;
	defaultValue?: string | null;
	onValueChange?: (value: string | null) => void;
	/** Allow the last open item to be closed. Default: true */
	collapsible?: boolean;
};

export type AccordionMultipleProps = AccordionBase & {
	type: "multiple";
	/** Controlled value: the open items */
	value?: string[];
	defaultValue?: string[];
	onValueChange?: (value: string[]) => void;
};

export type AccordionProps = AccordionSingleProps | AccordionMultipleProps;

export type AccordionItemProps = {
	value: string;
	trigger: JSX.Element | string;
	disabled?: boolean;
	class?: string;
	children: JSX.Element;
};

type AccordionContextValue = {
	headingLevel: () => AccordionHeadingLevel;
	isOpen: (value: string) => boolean;
	toggle: (value: string) => void;
};

const AccordionContext = createContext<AccordionContextValue>();

const nextTriggerIndex = (key: string, index: number, count: number): number | null => {
	if (key === "ArrowDown") return (index + 1) % count;
	if (key === "ArrowUp") return (index - 1 + count) % count;
	if (key === "Home") return 0;
	if (key === "End") return count - 1;
	return null;
};

/** Focus the next enabled trigger relative to the focused one; arrows wrap, Home/End jump. */
const navigateTriggers = (root: HTMLElement | undefined, event: KeyboardEvent) => {
	const trigger = event.target instanceof Element ? event.target.closest<HTMLElement>(".collapsible-trigger") : null;
	const item = trigger?.closest("[data-accordion-item]");
	if (!trigger || !item || !root?.contains(item)) return;

	const list = Array.from(
		root.querySelectorAll<HTMLElement>("[data-accordion-item]:not([data-disabled]) .collapsible-trigger"),
	);
	const index = list.indexOf(trigger);
	if (index === -1) return;
	const target = nextTriggerIndex(event.key, index, list.length);
	if (target === null) return;
	event.preventDefault();
	list[target].focus();
};

function AccordionFrame(props: { class?: string; rest: JSX.HTMLAttributes<HTMLDivElement>; children: JSX.Element }) {
	let root_ref: HTMLDivElement | undefined;
	const classes = () => `accordion ${props.class ?? ""}`.trim();
	return (
		<div
			ref={(el) => (root_ref = el)}
			class={classes()}
			onKeyDown={(event) => {
				navigateTriggers(root_ref, event);
			}}
			{...props.rest}
		>
			{props.children}
		</div>
	);
}

/**
 * Grouped disclosures with single or multiple open mode. Items are `AccordionItem`s, each
 * rendering a controlled `Collapsible` whose trigger sits inside a heading. ArrowUp/ArrowDown/
 * Home/End move focus between triggers, skipping disabled items.
 */
export function Accordion(props: AccordionProps) {
	return props.type === "multiple" ? <AccordionMultiple {...props} /> : <AccordionSingle {...props} />;
}

function AccordionSingle(props: AccordionSingleProps) {
	const [local, rest] = splitProps(props, [
		"value",
		"defaultValue",
		"onValueChange",
		"collapsible",
		"headingLevel",
		"children",
		"class",
	]);
	const [internal, setInternal] = createSignal(local.defaultValue ?? null);
	const selected = createMemo(() => (local.value !== undefined ? local.value : internal()));
	const isOpen = (item_value: string) => selected() === item_value;
	const toggleItem = (item_value: string) => {
		const open = selected() === item_value;
		if (open && local.collapsible === false) return;
		const next = open ? null : item_value;
		if (local.value === undefined) setInternal(next);
		local.onValueChange?.(next);
	};
	const context: AccordionContextValue = {
		headingLevel: () => local.headingLevel ?? 3,
		isOpen,
		toggle: toggleItem,
	};
	return (
		<AccordionContext.Provider value={context}>
			<AccordionFrame class={local.class} rest={rest}>
				{local.children}
			</AccordionFrame>
		</AccordionContext.Provider>
	);
}

function AccordionMultiple(props: AccordionMultipleProps) {
	const [local, rest] = splitProps(props, [
		"value",
		"defaultValue",
		"onValueChange",
		"headingLevel",
		"children",
		"class",
	]);
	const [internal, setInternal] = createSignal<readonly string[]>(local.defaultValue ?? []);
	const selected = createMemo(() => (local.value !== undefined ? local.value : internal()));
	const isOpen = (item_value: string) => selected().includes(item_value);
	const toggleItem = (item_value: string) => {
		const current = selected();
		const next = current.includes(item_value) ? current.filter((v) => v !== item_value) : [...current, item_value];
		if (local.value === undefined) setInternal(next);
		local.onValueChange?.(next);
	};
	const context: AccordionContextValue = {
		headingLevel: () => local.headingLevel ?? 3,
		isOpen,
		toggle: toggleItem,
	};
	return (
		<AccordionContext.Provider value={context}>
			<AccordionFrame class={local.class} rest={rest}>
				{local.children}
			</AccordionFrame>
		</AccordionContext.Provider>
	);
}

/**
 * One disclosure inside an `Accordion`. Must be rendered inside an `Accordion`; used outside
 * one it degrades to an uncontrolled Collapsible.
 */
export function AccordionItem(props: AccordionItemProps) {
	const [local] = splitProps(props, ["value", "trigger", "disabled", "children", "class"]);
	const ctx = useContext(AccordionContext);
	const classes = () => ["accordion-item", local.class ?? ""].filter(Boolean).join(" ");

	return (
		<div class={classes()} data-accordion-item data-disabled={local.disabled ? "" : undefined}>
			<Collapsible
				trigger={local.trigger}
				headingLevel={ctx?.headingLevel()}
				disabled={local.disabled}
				open={ctx?.isOpen(local.value)}
				onOpenChange={() => ctx?.toggle(local.value)}
			>
				{local.children}
			</Collapsible>
		</div>
	);
}
