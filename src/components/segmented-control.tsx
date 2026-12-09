import { type JSX, For, Show, createMemo, splitProps } from "solid-js";
import { Badge } from "./badge";

export type SegmentedItem = {
	value: string;
	/** Defaults to `value`. */
	label?: JSX.Element;
	count?: number;
	/** When every item has an href the control renders as a `<nav>` of links (SSR, deep-linkable). */
	href?: string;
	disabled?: boolean;
	/** Extra attributes for this item's `<a>`/`<button>`, e.g. `{ "data-testid": "view-list", class: "x" }`.
	 * `class` is appended; the control's own role/aria/href attributes win over the rest. */
	attrs?: Record<string, string | undefined>;
};

export type SegmentedControlSize = "sm" | "md";

export type SegmentedControlProps = {
	items: SegmentedItem[];
	value: string;
	onChange?: (value: string) => void;
	size?: SegmentedControlSize;
	/** Accessible name of the radiogroup / nav. */
	label?: string;
} & Omit<JSX.HTMLAttributes<HTMLElement>, "onChange" | "ref">;

const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown"]);
const PREV_KEYS = new Set(["ArrowLeft", "ArrowUp"]);

function SegmentContent(props: { item: SegmentedItem }) {
	return (
		<>
			<span class="segmented-label">{props.item.label ?? props.item.value}</span>
			<Show when={props.item.count !== undefined}>
				<Badge size="sm" class="segmented-count">
					{props.item.count}
				</Badge>
			</Show>
		</>
	);
}

/** `class` is merged by `itemClass`; everything else is spread before the control's own attributes. */
const ownAttrs = (item: SegmentedItem): Record<string, string | undefined> =>
	Object.fromEntries(Object.entries(item.attrs ?? {}).filter(([name]) => name !== "class"));

const itemClass = (item: SegmentedItem, active: boolean) =>
	["segmented-item", active ? "segmented-active" : "", item.attrs?.class ?? ""].filter(Boolean).join(" ");

export function SegmentedControl(props: SegmentedControlProps) {
	const [local, rest] = splitProps(props, ["items", "value", "onChange", "size", "label", "class"]);

	// Read once: an inline `items={[…]}` is a getter, so each read would rebuild any JSX labels.
	const items = createMemo(() => local.items);
	const asLinks = () => items().length > 0 && items().every((item) => item.href !== undefined);
	const classes = () => `segmented ${local.size === "sm" ? "segmented-sm" : ""} ${local.class ?? ""}`.trim();

	const enabled = () => items().filter((item) => !item.disabled);
	const focusIndex = () => {
		const index = enabled().findIndex((item) => item.value === local.value);
		return index === -1 ? 0 : index;
	};

	const handleKeyDown = (e: KeyboardEvent) => {
		const options = enabled();
		if (options.length === 0) return;
		const current = focusIndex();
		const target = (() => {
			if (NEXT_KEYS.has(e.key)) return (current + 1) % options.length;
			if (PREV_KEYS.has(e.key)) return (current - 1 + options.length) % options.length;
			if (e.key === "Home") return 0;
			if (e.key === "End") return options.length - 1;
			return undefined;
		})();
		if (target === undefined) return;
		e.preventDefault();
		const next = options[target];
		local.onChange?.(next.value);
		const group = e.currentTarget instanceof HTMLElement ? e.currentTarget : undefined;
		const buttons = group ? [...group.querySelectorAll<HTMLElement>("[data-value]")] : [];
		buttons.find((button) => button.dataset.value === next.value)?.focus();
	};

	return (
		<Show
			when={asLinks()}
			fallback={
				<div role="radiogroup" aria-label={local.label} class={classes()} onKeyDown={handleKeyDown} {...rest}>
					<For each={items()}>
						{(item) => {
							const checked = () => item.value === local.value;
							const tabbable = () => !item.disabled && enabled()[focusIndex()]?.value === item.value;
							return (
								<button
									{...ownAttrs(item)}
									type="button"
									role="radio"
									aria-checked={checked()}
									tabIndex={tabbable() ? 0 : -1}
									disabled={item.disabled}
									data-value={item.value}
									class={itemClass(item, checked())}
									onClick={() => local.onChange?.(item.value)}
								>
									<SegmentContent item={item} />
								</button>
							);
						}}
					</For>
				</div>
			}
		>
			<nav aria-label={local.label} class={classes()} {...rest}>
				<For each={items()}>
					{(item) => {
						const active = () => item.value === local.value;
						return (
							<a
								{...ownAttrs(item)}
								href={item.href}
								aria-current={active() ? "page" : undefined}
								aria-disabled={item.disabled ? "true" : undefined}
								class={itemClass(item, active())}
							>
								<SegmentContent item={item} />
							</a>
						);
					}}
				</For>
			</nav>
		</Show>
	);
}
