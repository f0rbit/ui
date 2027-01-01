import { For, Show, createMemo, omit } from "solid-js";
import { type JSX } from "@solidjs/web";
import { ariaBool } from "./aria";
import { Badge } from "./badge";
import { focusByKey } from "./focus";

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

/** `class` is merged by the class array below; everything else is spread before the control's own attributes. */
const ownAttrs = (item: SegmentedItem): Record<string, string | undefined> =>
	Object.fromEntries(Object.entries(item.attrs ?? {}).filter(([name]) => name !== "class"));

export function SegmentedControl(props: SegmentedControlProps) {
	const rest = omit(props, "items", "value", "onChange", "size", "label", "class");

	// Read once: an inline `items={[…]}` is a getter, so each read would rebuild any JSX labels.
	const items = createMemo(() => props.items);
	const asLinks = () => items().length > 0 && items().every((item) => item.href !== undefined);

	const enabled = () => items().filter((item) => !item.disabled);
	const focusIndex = () => {
		const index = enabled().findIndex((item) => item.value === props.value);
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
		props.onChange?.(next.value);
		const group = e.currentTarget instanceof HTMLElement ? e.currentTarget : undefined;
		const buttons = group ? [...group.querySelectorAll<HTMLElement>("[data-value]")] : [];
		focusByKey(buttons.find((button) => button.dataset.value === next.value));
	};

	return (
		<Show
			when={asLinks()}
			fallback={
				<div
					role="radiogroup"
					aria-label={props.label}
					class={["segmented", props.size === "sm" && "segmented-sm", props.class]}
					onKeyDown={handleKeyDown}
					{...rest}
				>
					<For each={items()}>
						{(item) => {
							const checked = () => item.value === props.value;
							const tabbable = () => !item.disabled && enabled()[focusIndex()]?.value === item.value;
							return (
								<button
									{...ownAttrs(item)}
									type="button"
									role="radio"
									aria-checked={ariaBool(checked())}
									tabindex={tabbable() ? 0 : -1}
									disabled={item.disabled}
									data-value={item.value}
									class={["segmented-item", checked() && "segmented-active", item.attrs?.class]}
									onClick={() => props.onChange?.(item.value)}
								>
									<SegmentContent item={item} />
								</button>
							);
						}}
					</For>
				</div>
			}
		>
			<nav aria-label={props.label} class={["segmented", props.size === "sm" && "segmented-sm", props.class]} {...rest}>
				<For each={items()}>
					{(item) => {
						const active = () => item.value === props.value;
						return (
							<a
								{...ownAttrs(item)}
								href={item.href}
								aria-current={active() ? "page" : undefined}
								aria-disabled={item.disabled ? "true" : undefined}
								class={["segmented-item", active() && "segmented-active", item.attrs?.class]}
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
