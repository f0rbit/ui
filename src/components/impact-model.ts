/**
 * ImpactPreview's pure model: which rows an access diff shows, and the counts behind its header.
 * Everything is a function of its arguments, so the server and the client derive the same rows
 * and hydration keys never drift.
 */

export type ImpactMember = { id: string; name: string; detail?: string; role?: string };

export type ImpactGroup = "added" | "unchanged";

export type ImpactInput = {
	removed: readonly ImpactMember[];
	added: readonly ImpactMember[];
	unchanged: readonly ImpactMember[];
	/** How many added people are listed before the rest fold (default 4) */
	addedVisible?: number;
	/** The unchanged fold's text; default: the first 3 names and an ellipsis */
	unchangedSummary?: string;
};

/** Which folds are open. */
export type ImpactExpanded = Readonly<Record<ImpactGroup, boolean>>;

export type ImpactSummary = { removed: number; added: number; unchanged: number };

export type ImpactMemberRow = { kind: "removed" | "added" | "unchanged"; member: ImpactMember };

/** A collapsed run: `count` people behind a disclosure; `preview` is its quiet text. */
export type ImpactFoldRow = { kind: "fold"; group: ImpactGroup; count: number; preview: string };

export type ImpactRow = ImpactMemberRow | ImpactFoldRow;

export const DEFAULT_ADDED_VISIBLE = 4;
const PREVIEW_NAMES = 3;

const previewOf = (members: readonly ImpactMember[]): string =>
	members
		.slice(0, PREVIEW_NAMES)
		.map((member) => member.name)
		.join(", ") + (members.length > PREVIEW_NAMES ? "…" : "");

export const impactSummary = (input: ImpactInput): ImpactSummary => ({
	removed: input.removed.length,
	added: input.added.length,
	unchanged: input.unchanged.length,
});

const memberRows = (kind: ImpactMemberRow["kind"], members: readonly ImpactMember[]): ImpactMemberRow[] =>
	members.map((member) => ({ kind, member }));

/**
 * Removed people first (always all of them), then the first `addedVisible` added, then one fold for
 * the rest of the added and one for the unchanged. An open fold keeps its row and the hidden people
 * follow it, so the disclosure button never moves.
 */
export function impactRows(input: ImpactInput, expanded: ImpactExpanded): ImpactRow[] {
	const visible = Math.max(0, Math.floor(input.addedVisible ?? DEFAULT_ADDED_VISIBLE));
	const shown = input.added.slice(0, visible);
	const hidden = input.added.slice(visible);
	const folds: ImpactRow[] = [
		...(hidden.length > 0
			? [
					{ kind: "fold", group: "added", count: hidden.length, preview: previewOf(hidden) } satisfies ImpactFoldRow,
					...(expanded.added ? memberRows("added", hidden) : []),
				]
			: []),
		...(input.unchanged.length > 0
			? [
					{
						kind: "fold",
						group: "unchanged",
						count: input.unchanged.length,
						preview: input.unchangedSummary ?? previewOf(input.unchanged),
					} satisfies ImpactFoldRow,
					...(expanded.unchanged ? memberRows("unchanged", input.unchanged) : []),
				]
			: []),
	];
	return [...memberRows("removed", input.removed), ...memberRows("added", shown), ...folds];
}
