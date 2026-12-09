import { type JSX, splitProps, createSignal, createMemo, For, Show } from "solid-js";
import { Chevron } from "./chevron";
import { Button } from "./button";

export type TreeNode<T = unknown> = {
	id: string;
	label: string;
	children?: TreeNode<T>[];
	data?: T;
};

export type TreeProps<T = unknown> = {
	nodes: TreeNode<T>[] | TreeNode<T>;
	renderNode?: (node: TreeNode<T>, depth: number) => JSX.Element;
	renderActions?: (node: TreeNode<T>, depth: number) => JSX.Element;
	showGuides?: boolean;
	defaultExpanded?: boolean | string[];
	expanded?: string[];
	onExpandedChange?: (expanded: string[]) => void;
	emptyMessage?: string;
	class?: string;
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

export function Tree<T = unknown>(props: TreeProps<T>) {
	const [local, rest] = splitProps(props, [
		"nodes",
		"renderNode",
		"renderActions",
		"showGuides",
		"defaultExpanded",
		"expanded",
		"onExpandedChange",
		"emptyMessage",
		"class",
	]);

	const normalizedNodes = (): TreeNode<T>[] => {
		const n = local.nodes;
		return Array.isArray(n) ? n : [n];
	};

	const initExpanded = (): string[] => {
		if (local.defaultExpanded === false) return [];
		if (Array.isArray(local.defaultExpanded)) return local.defaultExpanded;
		return collectAllIds(normalizedNodes());
	};

	const [internalExpanded, setInternalExpanded] = createSignal<string[]>(initExpanded());
	const isControlled = () => local.expanded !== undefined;
	const expandedIds = () => (local.expanded !== undefined ? local.expanded : internalExpanded());
	const showGuides = () => local.showGuides !== false;

	const toggle = (id: string) => {
		const current = expandedIds();
		const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
		if (!isControlled()) setInternalExpanded(next);
		local.onExpandedChange?.(next);
	};

	let tree_ref: HTMLDivElement | undefined;
	const visible = createMemo(() => flattenVisible(normalizedNodes(), expandedIds(), null));
	const [focusedId, setFocusedId] = createSignal<string>();
	/** The single tab stop: the last focused row while it is visible, else the first row. */
	const tabStopId = () => {
		const rows = visible();
		const focused = focusedId();
		return rows.some((row) => row.id === focused) ? focused : rows[0]?.id;
	};

	const focusRow = (id: string) => {
		setFocusedId(id);
		const row = Array.from(tree_ref?.querySelectorAll<HTMLElement>("[data-tree-id]") ?? []).find(
			(el) => el.dataset.treeId === id,
		);
		row?.focus();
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
		const target = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-tree-id]") : null;
		const id = target?.dataset.treeId;
		if (!id) return;
		const rows = visible();
		const index = rows.findIndex((row) => row.id === id);
		if (index === -1) return;
		const next = resolveKey(e.key, rows, index);
		if (next === null) return;
		e.preventDefault();
		focusRow(next);
	};

	const renderTreeNode = (
		node: TreeNode<T>,
		depth: number,
		index: number,
		sibling_count: number,
		ancestor_is_last: boolean[],
	): JSX.Element => {
		const hasChildren = () => (node.children?.length ?? 0) > 0;
		const isLast = () => index === sibling_count - 1;
		const expanded = () => expandedIds().includes(node.id);

		return (
			<>
				<div
					class="tree-node"
					role="treeitem"
					aria-expanded={hasChildren() ? expanded() : undefined}
					aria-level={depth + 1}
					aria-setsize={sibling_count}
					aria-posinset={index + 1}
					tabIndex={tabStopId() === node.id ? 0 : -1}
					data-tree-id={node.id}
					onFocus={() => setFocusedId(node.id)}
				>
					<Show when={showGuides()}>
						<div class="tree-guides">
							<For each={ancestor_is_last}>
								{(was_last) => <span class={was_last ? "tree-guide-empty" : "tree-guide-line"} />}
							</For>
							<Show when={depth > 0}>
								<span class={isLast() ? "tree-guide-corner" : "tree-guide-tee"} />
							</Show>
						</div>
					</Show>
					<Show when={hasChildren()}>
						<Button
							variant="ghost"
							icon
							size="sm"
							// Rows are reached with arrow keys; the toggle stays a mouse affordance.
							tabIndex={-1}
							onClick={() => {
								toggle(node.id);
							}}
							aria-label={expanded() ? "Collapse" : "Expand"}
							class="tree-toggle"
						>
							<Chevron expanded={expanded()} size="0.75em" />
						</Button>
					</Show>
					<Show when={local.renderNode} fallback={<span class="tree-content tree-label">{node.label}</span>}>
						{(render_node) => <span class="tree-content">{render_node()(node, depth)}</span>}
					</Show>
					<Show when={local.renderActions}>
						{(render_actions) => <span class="tree-actions">{render_actions()(node, depth)}</span>}
					</Show>
				</div>
				<Show when={hasChildren() && expanded()}>
					<For each={node.children}>
						{(child, i) =>
							renderTreeNode(child, depth + 1, i(), node.children?.length ?? 0, [...ancestor_is_last, isLast()])
						}
					</For>
				</Show>
			</>
		);
	};

	return (
		<div
			ref={(el) => (tree_ref = el)}
			class={`tree ${local.class ?? ""}`.trim()}
			role="tree"
			onKeyDown={handleKeyDown}
			{...rest}
		>
			<Show when={normalizedNodes().length === 0}>
				<div class="tree-empty">{local.emptyMessage ?? "No items"}</div>
			</Show>
			<For each={normalizedNodes()}>{(node, i) => renderTreeNode(node, 0, i(), normalizedNodes().length, [])}</For>
		</div>
	);
}
