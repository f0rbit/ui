import { describe, expect, test } from "bun:test";
import {
	buildComments,
	buildLayout,
	closeDraft,
	composerGuides,
	countReplies,
	draftFor,
	editDraft,
	guidesFor,
	markFailed,
	markSending,
	openDraft,
	replyTargetAt,
	sectionAt,
	type CommentDraft,
	type CommentItem,
	type CommentRow,
	type DeletedComment,
	type LiveComment,
} from "./comment-model";

const at = (): LiveComment<string>["time"] => ({ text: "2h ago", iso: "2026-12-26T10:00:00Z" });

const live = (
	id: string,
	author: string,
	body = `body ${id}`,
	extra: Partial<LiveComment<string>> = {},
): LiveComment<string> => ({
	id,
	author,
	time: at(),
	body,
	...extra,
});

const gone = (id: string, replies?: readonly CommentItem<string>[]): DeletedComment<string> => ({
	id,
	deleted: true,
	replies,
});

const rowOf = (id: string, parent_id: string | null, author = `author ${id}`): CommentRow<string> => ({
	id,
	parentId: parent_id,
	author,
	time: at(),
	body: `body ${id}`,
});

describe("buildComments: permalinks", () => {
	test("a row's time.href reaches its comment", () => {
		const time = { ...at(), href: "/item?id=1" };
		const [item] = buildComments([{ id: "a", parentId: null, author: "Ada", body: "x", time }]);
		expect(item).toMatchObject({ time: { href: "/item?id=1" } });
	});
});

const replyIds = (items: readonly CommentItem<string>[]): Map<string, string[]> => {
	const map = new Map<string, string[]>();
	const walk = (list: readonly CommentItem<string>[]): void => {
		for (const item of list) {
			map.set(
				item.id,
				(item.replies ?? []).map((reply) => reply.id),
			);
			walk(item.replies ?? []);
		}
	};
	walk(items);
	return map;
};

const sortGroups = (map: Map<string, string[]>) => new Map([...map].map(([id, group]) => [id, group.toSorted()]));

const base = (target: string | null, text: string): CommentDraft => ({ target, text, status: "editing" });

describe("buildComments", () => {
	test("rows in any order build the same tree; sibling order follows the row order", () => {
		const rows = [rowOf("a", null), rowOf("b", "a"), rowOf("c", "b"), rowOf("d", null), rowOf("e", "a")];
		expect(replyIds(buildComments(rows))).toEqual(
			new Map([
				["a", ["b", "e"]],
				["b", ["c"]],
				["c", []],
				["d", []],
				["e", []],
			]),
		);
		// Same rows in another order: identical parent→children shape (order-insensitive).
		expect(sortGroups(replyIds(buildComments(rows.toReversed())))).toEqual(sortGroups(replyIds(buildComments(rows))));
	});

	test("two orphans of one missing parent share one deleted entry", () => {
		const tree = buildComments([rowOf("a", null), rowOf("x", "gone"), rowOf("y", "gone")]);
		expect(tree).toHaveLength(2);
		const deleted = tree.find((item) => item.id === "gone");
		expect(deleted?.deleted).toBe(true);
		expect(deleted?.replies?.map((reply) => reply.id)).toEqual(["x", "y"]);
		expect(deleted && deleted.deleted === true).toBe(true);
	});

	test("a cycle ends and every row appears once", () => {
		const tree = buildComments([rowOf("a", null), rowOf("b", "c"), rowOf("c", "b"), rowOf("d", "c")]);
		const ids = [...replyIds(tree).keys()];
		expect(ids.toSorted()).toEqual(["a", "b", "c", "d"]);
		expect(replyIds(tree).get("b")).toEqual(["c"]);
		// The walk enters at b, so c's remaining child d still hangs under c; the back edge to b ends.
		expect(replyIds(tree).get("c")).toEqual(["d"]);
	});

	test("a reply hanging off a cycle keeps its parent even when its row comes first", () => {
		const tree = buildComments([rowOf("reply", "a"), rowOf("a", "b"), rowOf("b", "a")]);
		expect(tree).toHaveLength(1);
		expect(replyIds(tree).get("a")).toContain("reply");
	});

	test("an empty-string id works as an id and as a parent", () => {
		const tree = buildComments([rowOf("", null), rowOf("child", ""), rowOf("other", null)]);
		expect(replyIds(tree).get("")).toEqual(["child"]);
		expect(replyIds(tree).get("child")).toEqual([]);
		const rootEntry = tree.find((item) => item.id === "");
		expect(rootEntry !== undefined && rootEntry.deleted !== true ? rootEntry.author : undefined).toBe("author ");
	});

	test("a deleted row keeps its subtree under one node", () => {
		const deletedRow: CommentRow<string> = { id: "gone", parentId: null, deleted: true };
		const tree = buildComments([deletedRow, rowOf("x", "gone")]);
		const deleted = tree.find((item) => item.id === "gone");
		expect(deleted?.deleted).toBe(true);
		expect(deleted?.replies?.map((reply) => reply.id)).toEqual(["x"]);
	});
});

describe("countReplies", () => {
	test("counts all descendants", () => {
		const tree: CommentItem<string>[] = [
			live("a", "Maya", "root", {
				replies: [live("b", "Tom", "r", { replies: [live("c", "Ana", "rr")] }), live("d", "Sam", "r2")],
			}),
		];
		expect(countReplies(tree[0] ?? live("z", "x"))).toBe(3);
		expect(countReplies(live("leaf", "Lena"))).toBe(0);
	});
});

describe("guidesFor", () => {
	test("levels 0, 2, 3, 8, 9 and 11: 0, 2, 3, 8, 0 and 2 spans", () => {
		for (const [level, count] of [
			[0, 0],
			[2, 2],
			[3, 3],
			[8, 8],
			[9, 0],
			[11, 2],
		] as const) {
			expect(
				guidesFor(
					level,
					Array.from({ length: level }, () => false),
				).length,
			).toBe(count);
		}
	});

	test("0, 2, 0, 2, 0 and 2 spans stay visible when narrow", () => {
		for (const [level, visible] of [
			[0, 0],
			[2, 2],
			[3, 0],
			[8, 2],
			[9, 0],
			[11, 2],
		] as const) {
			const spans = guidesFor(
				level,
				Array.from({ length: level }, () => false),
			);
			expect(spans.filter((span) => !span.wideOnly).length).toBe(visible);
		}
	});

	test("the last span is the row's elbow; earlier spans continue the ancestors' rails", () => {
		// Row at level 2, its parent is the last sibling, the row itself is not.
		const spans = guidesFor(2, [true, false]);
		expect(spans[0]).toEqual({ kind: "empty", wideOnly: false });
		expect(spans[1]).toEqual({ kind: "tee", wideOnly: false });
		// Row at level 8: six wide-only rails, then the two narrow-visible ones.
		const deep = guidesFor(
			8,
			Array.from({ length: 8 }, () => false),
		);
		expect(deep.slice(0, 6).every((span) => span.wideOnly && span.kind === "line")).toBe(true);
		expect(deep.at(-1)).toEqual({ kind: "tee", wideOnly: false });
	});
});

describe("composerGuides", () => {
	test("the row's own elbow continues past the box: tee becomes line, corner becomes empty", () => {
		expect(composerGuides(guidesFor(2, [true, false]))).toEqual([
			{ kind: "empty", wideOnly: false },
			{ kind: "line", wideOnly: false },
		]);
		expect(composerGuides(guidesFor(2, [true, true]))).toEqual([
			{ kind: "empty", wideOnly: false },
			{ kind: "empty", wideOnly: false },
		]);
		// Ancestor rails pass through untouched.
		expect(
			composerGuides(
				guidesFor(
					8,
					Array.from({ length: 8 }, (_, i) => i % 2 === 0),
				),
			).at(0),
		).toEqual({
			kind: "empty",
			wideOnly: true,
		});
	});
});

describe("sections and the Replying to rule", () => {
	test("sections start every third level narrow and every ninth always", () => {
		expect(sectionAt(1)).toBeNull();
		expect(sectionAt(3)).toBe("narrow");
		expect(sectionAt(6)).toBe("narrow");
		expect(sectionAt(9)).toBe("always");
		expect(sectionAt(2)).toBeNull();
		expect(sectionAt(0)).toBeNull();
	});

	test("Replying to is built in from level 3 (narrow) and level 9 (always)", () => {
		expect(replyTargetAt(1)).toBeNull();
		expect(replyTargetAt(2)).toBeNull();
		expect(replyTargetAt(3)).toBe("narrow");
		expect(replyTargetAt(8)).toBe("narrow");
		expect(replyTargetAt(9)).toBe("always");
		expect(replyTargetAt(11)).toBe("always");
	});

	const nested = (): CommentItem<string>[] => {
		const alexandra = live("alexandra", "Alexandra", "deep");
		const tom2 = live("tom2", "Tom", "third", { replies: [alexandra] });
		const ana = live("ana", "Ana", "second", { replies: [tom2] });
		const tom = live("tom", "Tom", "first", { replies: [ana] });
		const sam = live("sam", "Sam", "later sibling");
		const lena = live("lena", "Lena", "top level");
		return [live("maya", "Maya", "root", { replies: [tom, sam] }), lena];
	};

	test("the reply after an open section gets the line; with the section closed it does not", () => {
		// Ana's replies start at level 3 (a narrow section). With the section open, Sam (the next
		// reply after it in reading order) takes the line at that section's width.
		const open = buildLayout(nested(), [], ["ana"]);
		expect(open.get("sam")?.target).toBe("narrow");
		// Section closed: no pending line for Sam.
		const closed = buildLayout(nested(), [], []);
		expect(closed.get("sam")?.target).toBeNull();
		// A top-level comment after the open section never takes the line.
		expect(open.get("lena")?.target).toBeNull();
	});

	test("a new top-level comment directly after an open section never takes the line", () => {
		const tree: CommentItem<string>[] = [
			live("maya", "Maya", "root", {
				replies: [
					live("tom", "Tom", "first", {
						replies: [live("ana", "Ana", "second", { replies: [live("tom2", "Tom", "third")] })],
					}),
				],
			}),
			live("lena", "Lena", "top level"),
		];
		const layout = buildLayout(tree, [], ["ana"]);
		expect(layout.get("lena")?.target).toBeNull();
	});

	test("a section inside a closed branch or section marks nothing", () => {
		expect(buildLayout(nested(), ["tom"], ["ana"]).get("sam")?.target).toBeNull();
		const chain = (ids: readonly string[]): CommentItem<string>[] =>
			ids.reduceRight<CommentItem<string>[]>((replies, id) => [live(id, id, id, { replies })], []);
		// l5's section sits inside l2's, which is still closed.
		const tree: CommentItem<string>[] = [
			live("l0", "l0", "l0", {
				replies: [...chain(["l1", "l2", "l3", "l4", "l5", "l6"]), live("after", "after")],
			}),
		];
		expect(buildLayout(tree, [], ["l5"]).get("after")?.target).toBeNull();
		expect(buildLayout(tree, [], ["l2", "l5"]).get("after")?.target).toBe("narrow");
	});

	test("the reply after an always-on section is marked at every width", () => {
		const deep = Array.from({ length: 9 }, (_, index) => `d${String(index + 1)}`).reduceRight<CommentItem<string>[]>(
			(replies, id) => [live(id, id, id, { replies })],
			[],
		);
		const tree: CommentItem<string>[] = [live("d0", "d0", "d0", { replies: [...deep, live("after", "after")] })];
		expect(buildLayout(tree, [], ["d2", "d5", "d8"]).get("after")?.target).toBe("always");
	});

	test("an unopened narrow section doesn't drop the line owed by an always-on section inside it", () => {
		// l8's replies sit at level 9 (always); the narrow section at l2 stays unopened.
		const chain = Array.from({ length: 9 }, (_, index) => `l${String(index + 3)}`).reduceRight<CommentItem<string>[]>(
			(replies, id) => [live(id, id, id, { replies })],
			[],
		);
		const tree: CommentItem<string>[] = [
			live("l0", "l0", "l0", {
				replies: [
					live("l1", "l1", "l1", { replies: [live("l2", "l2", "l2", { replies: chain })] }),
					live("after", "after"),
				],
			}),
		];
		expect(buildLayout(tree, [], ["l8"]).get("after")?.target).toBe("always");
		expect(buildLayout(tree, ["l2"], ["l8"]).get("after")?.target).toBeNull();
	});

	test("every reply inside an open section carries the built-in line", () => {
		const layout = buildLayout(nested(), [], ["ana"]);
		expect(layout.get("tom2")?.target).toBe("narrow");
		expect(layout.get("alexandra")?.target).toBe("narrow");
		expect(layout.get("tom")?.target).toBeNull();
	});

	test("the layout names the parent, and a deleted parent is marked", () => {
		const tree: CommentItem<string>[] = [
			live("a", "Maya", "root", {
				replies: [live("b", "Tom", "reply", { replies: [gone("c", [live("d", "Alexandra", "x")])] })],
			}),
		];
		const layout = buildLayout(tree, [], []);
		expect(layout.get("b")).toMatchObject({
			level: 1,
			parentId: "a",
			parentName: "Maya",
			parentDeleted: false,
			target: null,
		});
		expect(layout.get("c")).toMatchObject({ parentId: "b", parentName: "Tom", parentDeleted: false });
		expect(layout.get("d")).toMatchObject({
			level: 3,
			parentId: "c",
			parentName: undefined,
			parentDeleted: true,
			target: "narrow",
		});
	});
});

describe("draft transitions", () => {
	test("opening a second box closes a blank idle one and keeps one with text", () => {
		const withText = [base("a", "draft text")];
		expect(openDraft(withText, "b").map((draft) => draft.target)).toEqual(["a", "b"]);
		const blank = [base("a", "")];
		expect(openDraft(blank, "b").map((draft) => draft.target)).toEqual(["b"]);
	});

	test("a box holding only whitespace is blank", () => {
		expect(openDraft([base("a", " \n ")], "b").map((draft) => draft.target)).toEqual(["b"]);
	});

	test("a box that is sending or failed stays open when another opens", () => {
		const sending: CommentDraft[] = [{ target: "a", text: "", status: "sending" }];
		expect(openDraft(sending, "b").map((draft) => draft.target)).toEqual(["a", "b"]);
		const failed: CommentDraft[] = [{ target: "a", text: "", status: "failed", message: "Not sent." }];
		expect(openDraft(failed, "b").map((draft) => draft.target)).toEqual(["a", "b"]);
	});

	test("quoted text is inserted before existing text; a fresh box starts with it", () => {
		expect(openDraft([base("a", "existing")], "a", "quoted ").at(0)?.text).toBe("quoted existing");
		expect(openDraft([], "a", "quoted ").at(0)?.text).toBe("quoted ");
		expect(openDraft([], "a").at(0)).toMatchObject({ target: "a", text: "", status: "editing" });
	});

	test("re-opening a box keeps its status, and sending stays untouched by quotes", () => {
		const sending: CommentDraft[] = [{ target: "a", text: "typed", status: "sending" }];
		expect(openDraft(sending, "a", "quoted ").at(0)).toMatchObject({ status: "sending", text: "typed" });
		const failed: CommentDraft[] = [{ target: "a", text: "typed", status: "failed", message: "No." }];
		expect(openDraft(failed, "a").at(0)).toMatchObject({ status: "failed", message: "No." });
	});

	test("edit updates editing and failed boxes, never a sending one", () => {
		const drafts: CommentDraft[] = [base("a", "one"), { target: "b", text: "keep", status: "sending" }];
		const edited = editDraft(drafts, "a", "two");
		expect(draftFor(edited, "a")?.text).toBe("two");
		const failed: CommentDraft[] = [{ target: "a", text: "typed", status: "failed", message: "No." }];
		expect(draftFor(editDraft(failed, "a", "more"), "a")?.text).toBe("more");
		expect(draftFor(editDraft(drafts, "b", "nope"), "b")?.text).toBe("keep");
	});

	test("sending, failing and closing follow the draft", () => {
		expect(draftFor(markSending([base("a", "text")], "a"), "a")).toMatchObject({ status: "sending", text: "text" });
		expect(draftFor(markSending([{ target: "a", text: "t", status: "sending" }], "a"), "a")?.status).toBe("sending");
		const failed = markFailed([{ target: "a", text: "kept", status: "sending" }], "a", "Not sent.");
		expect(draftFor(failed, "a")).toMatchObject({ status: "failed", message: "Not sent.", text: "kept" });
		expect(closeDraft(failed, "a")).toEqual([]);
		expect(closeDraft([base("a", "x"), base(null, "y")], null).map((draft) => draft.target)).toEqual(["a"]);
	});
});
