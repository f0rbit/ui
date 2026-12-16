export type Rank<T> = (query: string, item: T) => number | null;

export type Ranked<T> = { item: T; index: number; score: number };

/**
 * Scores each item for the current query: lower is better, null hides the item
 * — a non-finite score (NaN, ±Infinity) also hides. Ordering is by score,
 * stable on input order.
 */
export const rankItems = <T>(items: readonly T[], query: string, rank: Rank<T>): Ranked<T>[] => {
	const scored = items.map((item, index) => {
		const raw = rank(query, item);
		return raw === null || !Number.isFinite(raw) ? null : { item, index, score: raw };
	});
	return scored
		.filter((entry): entry is Ranked<T> => entry !== null)
		.toSorted((a, b) => a.score - b.score || a.index - b.index);
};

/** A case-insensitive substring rank over a per-item text extractor: an empty query scores every item 0, a miss hides. */
export const substringRank =
	<T>(text: (item: T) => string): Rank<T> =>
	(query, item) => {
		if (query === "") return 0;
		return text(item).toLowerCase().includes(query.toLowerCase()) ? 0 : null;
	};
