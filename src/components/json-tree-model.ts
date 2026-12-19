import type { TreeNode } from "./tree";

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export type JsonNodeKind = "object" | "array" | "string" | "number" | "boolean" | "null" | "range";

export type JsonNodeData = {
	kind: JsonNodeKind;
	/** The root name, a property key, an array index as text, or "0 … 99" on a range row. */
	key: string;
	/** Array element index; undefined everywhere else. */
	index?: number;
	/** Chunk bounds; range rows only. */
	range?: { start: number; end: number };
	value: JsonValue;
	/** Devtools-style inline preview (decision 4:B); containers only. */
	preview?: string;
	/** The row's concise accessible name, surfaced through Tree's itemLabel. */
	a11yLabel: string;
};

export type JsonTreeNode = TreeNode<JsonNodeData>;

const PREVIEW_BUDGET = 60;
const PREVIEW_STRING_LIMIT = 24;
const LABEL_STRING_LIMIT = 80;
export const DEFAULT_CHUNK_SIZE = 100;

const BARE_KEY = /^[A-Za-z_$][\w$]*$/;

/** Cut `text` to `limit` characters: anything longer keeps limit - 1 characters plus "…". */
const cut = (text: string, limit: number): string => (text.length > limit ? `${text.slice(0, limit - 1)}…` : text);

/** A devtools-style inline preview of `value` (decision 4:B). Entries are appended
   with their ", " separator only while the running length stays at or under `budget`
   (60), counting characters inside the outer brackets; the first entry that does not
   fit, even collapsed, ends the list with ", …". Child containers get a one-level
   preview of their own; anything deeper, or a child that does not fit, collapses to
   {…}/[…], while empty containers always render {}/[]. Iteration stops at the
   budget, so the cost is O(budget) per node whatever the subtree size. */
export const previewOf = (value: JsonValue, budget: number = PREVIEW_BUDGET): string =>
	previewAtDepth(value, 2, budget);

const previewAtDepth = (value: JsonValue, depth: number, budget: number): string => {
	if (value === null) return "null";
	if (typeof value === "string") return JSON.stringify(cut(value, PREVIEW_STRING_LIMIT));
	if (typeof value === "number") return String(value);
	if (typeof value === "boolean") return String(value);
	const isArray = Array.isArray(value);
	if (depth <= 0) {
		// An empty container resolves exactly at zero cost; anything with entries collapses.
		return hasEntries(value) ? (isArray ? "[…]" : "{…}") : isArray ? "[]" : "{}";
	}
	return previewWalk(value, isArray, depth, budget);
};

const previewWalk = (
	value: JsonValue[] | { [key: string]: JsonValue },
	is_array: boolean,
	depth: number,
	budget: number,
): string => {
	let inner = "";
	let count = 0;
	const visit = (key: string | null, item: JsonValue): boolean => {
		const keyText = key === null ? "" : `${BARE_KEY.test(key) ? key : JSON.stringify(key)}: `;
		const separator = count === 0 ? "" : ", ";
		const full = keyText + previewAtDepth(item, depth - 1, budget);
		if (inner.length + separator.length + full.length <= budget) {
			inner += separator + full;
			count += 1;
			return true;
		}
		if (isContainer(item)) {
			const collapsed = `${keyText}${Array.isArray(item) ? "[…]" : "{…}"}`;
			if (inner.length + separator.length + collapsed.length <= budget) {
				inner += separator + collapsed;
				count += 1;
				return true;
			}
		}
		inner += `${count === 0 ? "" : ", "}…`;
		return false;
	};
	if (is_array) {
		for (const item of value as JsonValue[]) {
			if (!visit(null, item)) break;
		}
	} else {
		const record = value as { [key: string]: JsonValue };
		for (const key in record) {
			if (!visit(key, record[key])) break;
		}
	}
	return `${is_array ? "[" : "{"}${inner}${is_array ? "]" : "}"}`;
};

const isContainer = (value: JsonValue): value is JsonValue[] | { [key: string]: JsonValue } =>
	typeof value === "object" && value !== null;

const hasEntries = (value: object): boolean => {
	for (const key in value) {
		void key;
		return true;
	}
	return false;
};

const pointerEscape = (token: string): string => token.replaceAll("~", "~0").replaceAll("/", "~1");

/** Builds the whole tree eagerly: one row per JSON node, ids are RFC 6901 pointers
   ("" for the root). Arrays longer than `chunk_size` group their children into
   synthetic range rows "/items#0-99" whose real children keep true pointers
   "/items/0"… — range rows carry no preview. `previewOf` runs per container with its
   own budget, so no subtree is ever stringified. */
export const jsonToNodes = (
	value: JsonValue,
	chunk_size: number = DEFAULT_CHUNK_SIZE,
	root_name = "root",
): JsonTreeNode[] => [buildNode(value, "", root_name, undefined, Math.max(1, Math.floor(chunk_size)))];

const buildNode = (
	value: JsonValue,
	pointer: string,
	key: string,
	index: number | undefined,
	chunk_size: number,
): JsonTreeNode => {
	if (value === null || typeof value !== "object") {
		return { id: pointer, label: key, data: primitiveData(value, key, index) };
	}
	const isArray = Array.isArray(value);
	const count = isArray ? value.length : Object.keys(value).length;
	return {
		id: pointer,
		label: key,
		data: {
			kind: isArray ? "array" : "object",
			key,
			index,
			value,
			preview: previewOf(value),
			a11yLabel: `${key}, ${isArray ? "array" : "object"}, ${String(count)} ${isArray ? "items" : "keys"}`,
		},
		children: isArray ? arrayChildren(value, pointer, chunk_size) : objectChildren(value, pointer, chunk_size),
	};
};

const primitiveData = (
	value: string | number | boolean | null,
	key: string,
	index: number | undefined,
): JsonNodeData => {
	const kind: JsonNodeKind =
		value === null ? "null" : typeof value === "string" ? "string" : typeof value === "number" ? "number" : "boolean";
	const text = value === null ? "null" : typeof value === "string" ? cut(value, LABEL_STRING_LIMIT) : String(value);
	return {
		kind,
		key,
		index,
		value,
		a11yLabel: `${key}: ${text}`,
	};
};

const arrayChildren = (items: JsonValue[], pointer: string, chunk_size: number): JsonTreeNode[] => {
	if (items.length <= chunk_size) {
		return items.map((item, i) => buildNode(item, `${pointer}/${String(i)}`, String(i), i, chunk_size));
	}
	const ranges: JsonTreeNode[] = [];
	for (let start = 0; start < items.length; start += chunk_size) {
		const end = Math.min(start + chunk_size, items.length) - 1;
		const rangeKey = `${String(start)} … ${String(end)}`;
		ranges.push({
			id: `${pointer}#${String(start)}-${String(end)}`,
			label: `[${rangeKey}]`,
			data: {
				kind: "range",
				key: rangeKey,
				range: { start, end },
				value: items.slice(start, end + 1),
				a11yLabel: `${rangeKey}, array, ${String(end - start + 1)} items`,
			},
			children: items
				.slice(start, end + 1)
				.map((item, i) => buildNode(item, `${pointer}/${String(start + i)}`, String(start + i), start + i, chunk_size)),
		});
	}
	return ranges;
};

const objectChildren = (value: { [key: string]: JsonValue }, pointer: string, chunk_size: number): JsonTreeNode[] =>
	Object.entries(value).map(([k, v]) => buildNode(v, `${pointer}/${pointerEscape(k)}`, k, undefined, chunk_size));

/** Ids of the nodes at depth ≤ max_depth (the root is depth 0) — the seed for
   defaultExpandDepth, which expands the first defaultExpandDepth - 1 levels. */
export const idsToDepth = (nodes: JsonTreeNode[], max_depth: number): string[] => {
	const walk = (list: JsonTreeNode[], depth: number): string[] =>
		list.flatMap((node) =>
			depth > max_depth ? [] : [node.id, ...(node.children ? walk(node.children, depth + 1) : [])],
		);
	return walk(nodes, 0);
};
