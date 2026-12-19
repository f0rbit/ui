/**
 * Tree's visible-row flatten, extracted so Waterfall's treegrid reuses it
 * (plan Task 4.1). Behaviour is Tree's, unchanged: a node is visible iff every
 * ancestor is expanded, and each parent is followed directly by its children.
 * The input is structural — anything with an `id` and optional `children`
 * (TreeNode, WaterfallSpan) — because the row callbacks never need the payload.
 */

/** One currently-visible row, in draw order — what Up/Down walk. */
export type FlatVisibleRow = {
	id: string;
	parentId: string | null;
	hasChildren: boolean;
};

type Flattenable = { id: string; children?: readonly Flattenable[] };

export const flattenVisible = (
	nodes: readonly Flattenable[],
	expanded: readonly string[],
	parent_id: string | null,
): FlatVisibleRow[] =>
	nodes.flatMap((node) => {
		const hasChildren = (node.children?.length ?? 0) > 0;
		const self: FlatVisibleRow = { id: node.id, parentId: parent_id, hasChildren };
		if (!hasChildren || !expanded.includes(node.id)) return [self];
		return [self, ...flattenVisible(node.children ?? [], expanded, node.id)];
	});
