import { For, Show, createMemo, createSignal, omit, onCleanup, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ariaBool } from "./aria";
import { Chevron } from "./chevron";
import { Button } from "./button";

export type TreeNode<T = unknown> = {
	id: string;
	label: string;
	children?: TreeNode<T>[];
	data?: T;
};

/** What the row callbacks know about the node's expansion; `expanded`/`childCount` are reactive getters. */
export type TreeNodeState = {
	expanded: boolean;
	toggle: () => void;
	childCount: number;
};

export type TreeProps<T = unknown> = {
	nodes: TreeNode<T>[] | TreeNode<T>;
	renderNode?: (node: TreeNode<T>, depth: number, state: TreeNodeState) => JSX.Element;
	renderBody?: (node: TreeNode<T>, depth: number, state: TreeNodeState) => JSX.Element;
	renderActions?: (node: TreeNode<T>, depth: number) => JSX.Element;
	/** Row keyboard hook, called after the interactive-descendant guard (keys from a
	   link/button/input inside the row never reach it) with the row's `data-tree-id`.
	   Return true to consume the key; the tree then skips its own navigation. */
	onRowKey?: (rowId: string, event: KeyboardEvent) => boolean;
	/** Accessible name of the tree root. */
	label?: string;
	/** Concise name per row; a parent's name then excludes its nested group's text. */
	itemLabel?: (node: TreeNode<T>, depth: number) => string;
	showGuides?: boolean;
	defaultExpanded?: boolean | string[];
	expanded?: string[];
	onExpandedChange?: (expanded: string[]) => void;
	emptyMessage?: string;
	/** ClassValue, not string: the prop is forwarded into this component's own class array. */
	class?: JSX.ClassValue;
};

export type FlatTreeItem = {
	id: string;
	label: string;
	parentId?: string | null;
	[key: string]: unknown;
};

type VisibleItem = { id: string; parentId: string | null; hasChildren: boolean };

/** The rows currently rendered, in order — what Up/Down walk. */
const flattenVisible = <T,>(nodes: TreeNode<T>[], expanded: string[], parent_id: string | null): VisibleItem[] =>
	nodes.flatMap((node) => {
		const hasChildren = (node.children?.length ?? 0) > 0;
		const self: VisibleItem = { id: node.id, parentId: parent_id, hasChildren };
		if (!hasChildren || !expanded.includes(node.id)) return [self];
		return [self, ...flattenVisible(node.children ?? [], expanded, node.id)];
	});

const collectAllIds = <T,>(nodes: TreeNode<T>[]): string[] =>
	nodes.flatMap((n) => [n.id, ...(n.children ? collectAllIds(n.children) : [])]);

export function buildTree<T extends FlatTreeItem>(items: T[]): TreeNode<T>[] {
	const childrenMap = new Map<string | null, T[]>();
	for (const item of items) {
		const parentId = item.parentId ?? null;
		const siblings = childrenMap.get(parentId) ?? [];
		siblings.push(item);
		childrenMap.set(parentId, siblings);
	}

	const build = (parent_id: string | null): TreeNode<T>[] => {
		const children = childrenMap.get(parent_id) ?? [];
		return children.map((item) => ({
			id: item.id,
			label: item.label,
			data: item,
			children: build(item.id),
		}));
	};

	return build(null);
}

/** Keys from inside a link, button or form control in content/body belong to that control, not the tree. */
const interactiveSelector = "a, button, input, textarea, select, [contenteditable]";

export function Tree<T = unknown>(props: TreeProps<T>) {
	const rest = omit(
		props,
		"nodes",
		"renderNode",
		"renderBody",
		"renderActions",
		"onRowKey",
		"label",
		"itemLabel",
		"showGuides",
		"defaultExpanded",
		"expanded",
		"onExpandedChange",
		"emptyMessage",
		"class",
	);

	const normalizedNodes = (): TreeNode<T>[] => {
		const n = props.nodes;
		return Array.isArray(n) ? n : [n];
	};

	const initExpanded = (): string[] => {
		if (props.defaultExpanded === false) return [];
		if (Array.isArray(props.defaultExpanded)) return props.defaultExpanded;
		return collectAllIds(normalizedNodes());
	};

	// `defaultExpanded` is read once by contract — the one-time seed the migration guide endorses.
	const [internalExpanded, setInternalExpanded] = createSignal<string[]>(untrack(initExpanded));
	const isControlled = () => props.expanded !== undefined;
	const expandedIds = () => (props.expanded !== undefined ? props.expanded : internalExpanded());
	const showGuides = () => props.showGuides !== false;
	/** A toggle exists anywhere in the data iff some top-level node has children (deeper toggles
	   require a chain of them). Leaves get spacers only then, so a flat all-leaf tree keeps its
	   zero indent. */
	const anyToggle = () => normalizedNodes().some((n) => (n.children?.length ?? 0) > 0);

	const toggle = (id: string) => {
		const current = expandedIds();
		const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
		if (!isControlled()) setInternalExpanded(next);
		props.onExpandedChange?.(next);
	};

	const visible = createMemo(() => flattenVisible(normalizedNodes(), expandedIds(), null));
	/** Rows cache themselves here on mount, so keyboard navigation never walks the DOM. */
	const rowElements = new Map<string, HTMLElement>();
	const [focusedId, setFocusedId] = createSignal<string>();
	/** The single tab stop: the last focused row while it is visible, else the first row. */
	const tabStopId = () => {
		const rows = visible();
		const focused = focusedId();
		return rows.some((row) => row.id === focused) ? focused : rows[0]?.id;
	};

	const focusRow = (id: string) => {
		setFocusedId(id);
		rowElements.get(id)?.focus();
	};

	/** Returns the row to move to, or null when the key isn't a tree key. Expands/collapses as a side effect. */
	const resolveKey = (key: string, rows: VisibleItem[], index: number): string | null => {
		const row = rows[index];
		const isExpanded = expandedIds().includes(row.id);
		if (key === "ArrowDown") return rows[Math.min(index + 1, rows.length - 1)].id;
		if (key === "ArrowUp") return rows[Math.max(index - 1, 0)].id;
		if (key === "Home") return rows[0].id;
		if (key === "End") return rows[rows.length - 1].id;
		if (key === "ArrowRight") {
			if (!row.hasChildren) return row.id;
			if (!isExpanded) toggle(row.id);
			// Expanded rows are directly followed by their first child.
			return isExpanded ? rows[index + 1].id : row.id;
		}
		if (key === "ArrowLeft") {
			if (row.hasChildren && isExpanded) {
				toggle(row.id);
				return row.id;
			}
			return row.parentId ?? row.id;
		}
		return null;
	};

	const handleKeyDown = (e: KeyboardEvent) => {
		const target = e.target instanceof Element ? e.target : null;
		if (target?.closest(interactiveSelector)) return;
		const id = target?.closest<HTMLElement>("[data-tree-id]")?.dataset.treeId;
		if (id === undefined) return;
		if (props.onRowKey?.(id, e)) return;
		const rows = visible();
		const index = rows.findIndex((row) => row.id === id);
		if (index === -1) return;
		const next = resolveKey(e.key, rows, index);
		if (next === null) return;
		e.preventDefault();
		focusRow(next);
	};

	// The row renderer is called from `<For>` row callbacks, whose bodies are owners, not
	// tracking scopes — so every reactive read (`index()`, `isLast()`, `expanded()`) happens in
	// JSX expressions or accessors, never at the top of the callback.
	const renderTreeNode = (
		node: TreeNode<T>,
		depth: number,
		index: () => number,
		sibling_count: () => number,
		ancestor_is_last: Array<() => boolean>,
	): JSX.Element => {
		const hasChildren = () => (node.children?.length ?? 0) > 0;
		const isLast = () => index() === sibling_count() - 1;
		const expanded = () => expandedIds().includes(node.id);
		const nodeState: TreeNodeState = {
			get expanded() {
				return expanded();
			},
			get childCount() {
				return node.children?.length ?? 0;
			},
			toggle: () => {
				toggle(node.id);
			},
		};
		onCleanup(() => rowElements.delete(node.id));

		return (
			<div
				class="tree-node"
				role="treeitem"
				aria-expanded={hasChildren() ? ariaBool(expanded()) : undefined}
				aria-level={depth + 1}
				aria-setsize={sibling_count()}
				aria-posinset={index() + 1}
				aria-label={props.itemLabel?.(node, depth)}
				tabindex={tabStopId() === node.id ? 0 : -1}
				data-tree-id={node.id}
				onFocus={() => {
					setFocusedId(node.id);
				}}
				ref={(el) => rowElements.set(node.id, el)}
			>
				<div class={["tree-main", { "has-toggle": hasChildren() }]}>
					<Show when={showGuides()}>
						<div class="tree-guides">
							<For each={ancestor_is_last}>
								{(was_last) => <span class={was_last() ? "tree-guide-empty" : "tree-guide-line"} />}
							</For>
							<Show when={depth > 0}>
								<span class={isLast() ? "tree-guide-corner" : "tree-guide-tee"} />
							</Show>
						</div>
					</Show>
					<div class="tree-col">
						<div class="tree-line">
							<Show when={!hasChildren() && anyToggle()}>
								<span class="tree-toggle-spacer" aria-hidden="true" />
							</Show>
							<Show when={hasChildren()}>
								<Button
									variant="ghost"
									icon
									size="sm"
									// Rows are reached with arrow keys; the toggle stays a mouse affordance.
									tabindex={-1}
									onClick={() => {
										toggle(node.id);
									}}
									aria-label={expanded() ? "Collapse" : "Expand"}
									class="tree-toggle"
								>
									<Chevron expanded={expanded()} size="0.75em" />
								</Button>
							</Show>
							<Show when={props.renderNode} fallback={<span class="tree-content tree-label">{node.label}</span>}>
								{(render_node) => <span class="tree-content">{render_node()(node, depth, nodeState)}</span>}
							</Show>
							<Show when={props.renderActions}>
								{(render_actions) => <span class="tree-actions">{render_actions()(node, depth)}</span>}
							</Show>
						</div>
						<Show when={props.renderBody}>
							{(render_body) => <div class="tree-body">{render_body()(node, depth, nodeState)}</div>}
						</Show>
					</div>
				</div>
				<Show when={hasChildren() && expanded()}>
					<div role="group">
						<For each={node.children}>
							{(child, i) =>
								renderTreeNode(child, depth + 1, i, () => node.children?.length ?? 0, [...ancestor_is_last, isLast])
							}
						</For>
					</div>
				</Show>
			</div>
		);
	};

	return (
		<div class={["tree", props.class]} role="tree" aria-label={props.label} onKeyDown={handleKeyDown} {...rest}>
			<Show when={normalizedNodes().length === 0}>
				<div class="tree-empty">{props.emptyMessage ?? "No items"}</div>
			</Show>
			<For each={normalizedNodes()}>{(node, i) => renderTreeNode(node, 0, i, () => normalizedNodes().length, [])}</For>
		</div>
	);
}
