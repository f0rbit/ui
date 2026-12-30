/**
 * Pure model for CommentThread: the comment data types, flat-row building, guide/section
 * geometry and the draft state transitions. No Solid imports — the component and its tests
 * build on these directly.
 */

import type { BadgeVariant } from "./badge";

export type CommentRole = { label: string; variant?: BadgeVariant };

/** Relative time as the app formats it once on the server, plus the machine date. */
export type CommentTime = { text: string; iso: string; title?: string; href?: string };

type CommentBase<T> = { id: string; replies?: readonly CommentItem<T>[] };

export type LiveComment<T> = CommentBase<T> & {
	deleted?: false;
	author: string;
	role?: CommentRole;
	time: CommentTime;
	body: T;
	/** Default true when `onReply` is passed. */
	canReply?: boolean;
	/** Default FALSE: deleting is opt-in per comment. */
	canDelete?: boolean;
};

export type DeletedComment<T> = CommentBase<T> & { deleted: true };

export type CommentItem<T> = LiveComment<T> | DeletedComment<T>;

/** A `buildComments` input row: flat, with `parentId: string | null` (null = top level). */
export type CommentRow<T> =
	| (Omit<LiveComment<T>, "replies"> & { parentId: string | null })
	| (Omit<DeletedComment<T>, "replies"> & { parentId: string | null });

export type CommentAction = {
	label: string;
	disabled?: boolean;
	/** `reply()` opens the reply box for this comment, optionally seeding it with text. */
	onSelect: (reply: (draft?: string) => void) => void;
};

const isDeleted = <T>(item: CommentItem<T>): item is DeletedComment<T> => item.deleted === true;

/**
 * Builds the comment tree from flat rows. A row whose parent is missing becomes one
 * "Comment deleted" entry (keyed by that parent id) holding its replies — two orphans of one
 * missing parent share the entry. A cycle ends at its first repeat; every row appears exactly
 * once. Sibling order follows the row order.
 */
export function buildComments<T>(rows: readonly CommentRow<T>[]): CommentItem<T>[] {
	const ids = new Set<string>();
	const childrenOf = new Map<string | null, CommentRow<T>[]>();
	for (const row of rows) {
		ids.add(row.id);
		const parentId = row.parentId ?? null;
		const siblings = childrenOf.get(parentId) ?? [];
		siblings.push(row);
		childrenOf.set(parentId, siblings);
	}

	const emitted = new Set<string>();
	const itemOf = (row: CommentRow<T>): CommentItem<T> => {
		emitted.add(row.id);
		const replies: CommentItem<T>[] = [];
		for (const child of childrenOf.get(row.id) ?? []) {
			if (emitted.has(child.id)) continue;
			replies.push(itemOf(child));
		}
		if (row.deleted === true) {
			return { id: row.id, deleted: true, replies };
		}
		const live = row as LiveComment<T>;
		return {
			id: row.id,
			author: live.author,
			role: live.role,
			time: live.time,
			body: live.body,
			canReply: live.canReply,
			canDelete: live.canDelete,
			replies,
		};
	};

	const result: CommentItem<T>[] = [];
	for (const root of childrenOf.get(null) ?? []) {
		if (!emitted.has(root.id)) result.push(itemOf(root));
	}

	// Missing parents first, in first-appearance order, one deleted entry per missing id.
	const orphanGroups = new Map<string, CommentItem<T>[]>();
	for (const row of rows) {
		if (emitted.has(row.id)) continue;
		const missingId = row.parentId ?? null;
		if (missingId === null || ids.has(missingId)) continue;
		const group = orphanGroups.get(missingId) ?? [];
		group.push(itemOf(row));
		orphanGroups.set(missingId, group);
	}
	for (const [id, group] of orphanGroups) result.push({ id, deleted: true, replies: group });

	// Cycle leftovers: rows whose parent exists but was never reached become top-level entries;
	// the visited guard above keeps every row at exactly one place.
	// Each starts from a row on the cycle itself, so a reply hanging off it keeps its parent.
	const byId = new Map(rows.map((row) => [row.id, row]));
	const onCycle = (row: CommentRow<T>): CommentRow<T> => {
		const seen = new Set<string>();
		let node = row;
		while (!seen.has(node.id)) {
			seen.add(node.id);
			node = byId.get(node.parentId ?? "") ?? node;
		}
		return node;
	};
	for (const row of rows) {
		if (emitted.has(row.id)) continue;
		result.push(itemOf(onCycle(row)));
	}
	return result;
}

/** Every descendant of `item`, at all depths. */
export function countReplies<T>(item: CommentItem<T>): number {
	return (item.replies ?? []).reduce((total, reply) => total + 1 + countReplies(reply), 0);
}

export type GuideSpan = {
	kind: "line" | "empty" | "tee" | "corner";
	/** Hidden in a narrow container (the level's section starts there). */
	wideOnly: boolean;
};

/**
 * Guide spans for a row at `level` (0 = top): `level % 9` spans survive at every width, and
 * only the last `level % 3` stay visible in a narrow container. `rails` holds `level` is-last
 * flags, for levels 1 to `level` (top-level comments draw no rail): the last is the row's own
 * elbow (corner/tee), the earlier ones its ancestors' rails (empty/line).
 */
export function guidesFor(level: number, rails: readonly boolean[]): GuideSpan[] {
	const count = level % 9;
	const visibleNarrow = level % 3;
	const first = level - count;
	return Array.from({ length: count }, (_, index): GuideSpan => {
		const rail = rails.at(first + index) ?? false;
		return {
			kind: index === count - 1 ? (rail ? "corner" : "tee") : rail ? "empty" : "line",
			wideOnly: index < count - visibleNarrow,
		};
	});
}

/** The reply box's guides: the row's own elbow continues past the box (tee→line, corner→empty). */
export function composerGuides(spans: readonly GuideSpan[]): GuideSpan[] {
	return spans.map((span, index) => {
		if (index !== spans.length - 1) return span;
		if (span.kind === "tee") return { ...span, kind: "line" };
		if (span.kind === "corner") return { ...span, kind: "empty" };
		return span;
	});
}

/**
 * Whether the replies AT `child_level` start a "Continue thread" section, and at which widths
 * it applies: every third level in a narrow container, every ninth at any width.
 */
export function sectionAt(child_level: number): CommentSectionWidth | null {
	if (child_level <= 0) return null;
	if (child_level % 9 === 0) return "always";
	if (child_level % 3 === 0) return "narrow";
	return null;
}

/** The built-in "Replying to" line for a reply at `level`: always from level 9, narrow from 3. */
export function replyTargetAt(level: number): CommentSectionWidth | null {
	if (level >= 9) return "always";
	if (level >= 3) return "narrow";
	return null;
}

export type CommentSectionWidth = "always" | "narrow";

export type CommentRowLayout = {
	level: number;
	parentId: string | null;
	parentName: string | undefined;
	parentDeleted: boolean;
	/** The section this row's replies form, if any. */
	section: CommentSectionWidth | null;
	/** Where the visible "Replying to" line applies for this row. */
	target: CommentSectionWidth | null;
};

const wider = (a: CommentSectionWidth | null, b: CommentSectionWidth | null): CommentSectionWidth | null =>
	a === "always" || b === "always" ? "always" : (a ?? b);

const alwaysOnly = (width: CommentSectionWidth | null): CommentSectionWidth | null =>
	width === "always" ? width : null;

/**
 * Per-row rendering metadata, in reading order: level, parent identity, the row's section and
 * its visible "Replying to" width. The extra rule — the reply following an open section names
 * its own parent too — needs the section-open state, so `continued` lists the opened section
 * ids. A section hidden in a closed branch or section marks nothing, and a top-level comment
 * never takes the line.
 */
export function buildLayout<T>(
	items: readonly CommentItem<T>[],
	collapsed: readonly string[],
	continued: readonly string[],
): Map<string, CommentRowLayout> {
	const closed = new Set(collapsed);
	const opened = new Set(continued);
	const map = new Map<string, CommentRowLayout>();
	let pending: CommentSectionWidth | null = null;

	const walk = (
		replies: readonly CommentItem<T>[] | undefined,
		level: number,
		parent: { id: string; name: string | undefined; deleted: boolean } | null,
	): void => {
		if (replies === undefined) return;
		for (const item of replies) {
			const target = level > 0 ? wider(replyTargetAt(level), pending) : null;
			pending = null;
			const deleted = isDeleted(item);
			const section = (item.replies?.length ?? 0) > 0 ? sectionAt(level + 1) : null;
			map.set(item.id, {
				level,
				parentId: parent?.id ?? null,
				parentName: parent?.name,
				parentDeleted: parent?.deleted ?? false,
				section,
				target,
			});
			walk(
				item.replies,
				level + 1,
				deleted ? { id: item.id, name: undefined, deleted: true } : { id: item.id, name: item.author, deleted: false },
			);
			const unopened = section !== null && !opened.has(item.id);
			if (closed.has(item.id) || (unopened && section === "always")) pending = null;
			// An unopened narrow section is still on show at wide widths, so an "always" line survives it.
			else if (unopened) pending = alwaysOnly(pending);
			else pending = wider(pending, section);
		}
	};
	walk(items, 0, null);
	return map;
}

export type CommentDraftStatus = { status: "editing" } | { status: "sending" } | { status: "failed"; message: string };

export type CommentDraft = {
	/** The comment the box replies to; null = a new top-level comment. */
	target: string | null;
	text: string;
} & CommentDraftStatus;

export function draftFor(drafts: readonly CommentDraft[], target: string | null): CommentDraft | undefined {
	return drafts.find((draft) => draft.target === target);
}

/** Empty or only whitespace: nothing to send, and nothing lost if its box closes. */
export const isBlank = (text: string): boolean => text.trim() === "";

/**
 * Opens (or returns to) the box for `target`. Only Cancel or a successful send discards text:
 * a blank, idle box elsewhere closes, but a box with text, one that is sending or one that
 * failed stays open. `quoted` is inserted before the existing text (an open box is returned to
 * as it is, except for the insertion).
 */
export function openDraft(drafts: readonly CommentDraft[], target: string | null, quoted = ""): CommentDraft[] {
	const existing: CommentDraft = draftFor(drafts, target) ?? { target, text: "", status: "editing" };
	const kept = drafts.filter(
		(draft) => draft.target !== target && !(draft.status === "editing" && isBlank(draft.text)),
	);
	const opened = existing.status === "sending" ? existing : { ...existing, text: quoted + existing.text };
	return [...kept, opened];
}

export function editDraft(drafts: readonly CommentDraft[], target: string | null, text: string): CommentDraft[] {
	return drafts.map((draft) => (draft.target === target && draft.status !== "sending" ? { ...draft, text } : draft));
}

export function markSending(drafts: readonly CommentDraft[], target: string | null): CommentDraft[] {
	return drafts.map((draft) =>
		draft.target === target && draft.status !== "sending"
			? { target: draft.target, text: draft.text, status: "sending" }
			: draft,
	);
}

export function markFailed(drafts: readonly CommentDraft[], target: string | null, message: string): CommentDraft[] {
	return drafts.map((draft) =>
		draft.target === target && draft.status === "sending"
			? { target: draft.target, text: draft.text, status: "failed", message }
			: draft,
	);
}

export function closeDraft(drafts: readonly CommentDraft[], target: string | null): CommentDraft[] {
	return drafts.filter((draft) => draft.target !== target);
}
