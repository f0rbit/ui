import { afterEach, describe, expect, test } from "bun:test";
import { createSignal, flush } from "solid-js";
import { cleanup, fireEvent, render, within } from "../../test/solid";
import { CommentThread, type CommentAction, type CommentItem, type LiveComment } from "./comment-thread";

afterEach(cleanup);

const at = (): LiveComment<string>["time"] => ({ text: "2h ago", iso: "2026-12-26T10:00:00Z" });

const live = (
	id: string,
	author: string,
	body: string,
	extra: Partial<LiveComment<string>> = {},
): LiveComment<string> => ({ id, author, time: at(), body, ...extra });

const gone = (id: string, replies?: readonly CommentItem<string>[]): CommentItem<string> => ({
	id,
	deleted: true,
	replies,
});

const bodyRender = (body: string) => <p>{body}</p>;

const ana = (): CommentItem<string> =>
	live("ana", "Ana Díaz", "What if only one seat is paid for?", {
		replies: [
			live("tom-2", "Tom Ellis", "The unpaid seat goes back on sale.", {
				replies: [live("alexandra", "Alexandra van den Berg", "I found that event in the log.")],
			}),
		],
	});

/** Maya → Tom → Ana(section start) → Tom-2 → Alexandra, with Sam as the reply after and Lena top-level. */
const nested = (): CommentItem<string>[] => [
	live("maya", "Maya Chen", "Can the same person hold two seats?", {
		replies: [
			live("tom", "Tom Ellis", "Yes, on a single booking.", { replies: [ana()] }),
			live("sam", "Sam Patel", "We hit this on mobile too."),
		],
	}),
	live("lena", "Lena Park", "Is there parking?"),
];

type SendFake = {
	onReply: (parent: LiveComment<string>, text: string) => Promise<void>;
	calls: Array<{ parent: string; text: string }>;
	settle: () => void;
	fail: (reason?: Error) => void;
};

const deferred = (): { promise: Promise<void>; settle: () => void; fail: (reason?: Error) => void } => {
	let resolveRef!: () => void;
	let rejectRef!: (reason: Error) => void;
	const promise = new Promise<void>((resolve, reject) => {
		resolveRef = resolve;
		rejectRef = reject;
	});
	return {
		promise,
		settle: () => {
			resolveRef();
		},
		fail: (reason = new Error("offline")) => {
			rejectRef(reason);
		},
	};
};

/** A send handler that parks each call on a manual deferred; settle/fail the latest one. */
const sendFake = (): SendFake => {
	const calls: Array<{ parent: string; text: string }> = [];
	let current: ReturnType<typeof deferred> | undefined;
	return {
		onReply: (parent, body) => {
			calls.push({ parent: parent.id, text: body });
			current = deferred();
			return current.promise;
		},
		calls,
		settle: () => current?.settle(),
		fail: (reason) => current?.fail(reason),
	};
};

/** Drains promise continuations and Solid's flush together; repeat passes cover onFlush chains. */
const drain = async (): Promise<void> => {
	for (let pass = 0; pass < 4; pass += 1) {
		await Promise.resolve();
		flush();
	}
};

const article = (root: ParentNode, id: string): HTMLElement =>
	root.querySelector(`article[data-comment-id="${id}"]`) as HTMLElement;

/** The comment's <li>: the row (guides + article), the reply box and the replies list. */
const itemOf = (root: ParentNode, id: string): HTMLElement =>
	article(root, id).closest(".comment-thread-item") as HTMLElement;

const textareaIn = (root: ParentNode): HTMLTextAreaElement => root.querySelector("textarea") as HTMLTextAreaElement;

const buttonIn = (root: ParentNode, selector: string): HTMLButtonElement =>
	root.querySelector(selector) as HTMLButtonElement;

const replyButton = (root: ParentNode, id: string): HTMLButtonElement =>
	article(root, id).querySelector(".comment-thread-reply") as HTMLButtonElement;

const typeIn = (root: ParentNode, value = "a reply"): void => {
	fireEvent.input(textareaIn(root), { target: { value } });
};

const mount = (
	items: readonly CommentItem<string>[] | (() => readonly CommentItem<string>[]),
	handlers: {
		onReply?: (parent: LiveComment<string>, text: string) => void | Promise<void>;
		onComment?: (text: string) => void | Promise<void>;
		onDelete?: (comment: LiveComment<string>) => void | Promise<void>;
		actions?: (comment: LiveComment<string>) => readonly CommentAction[];
		collapsed?: readonly string[];
		defaultCollapsed?: readonly string[];
		onCollapsedChange?: (ids: string[]) => void;
	} = {},
) =>
	render(() => (
		<CommentThread
			label="Thread"
			items={typeof items === "function" ? items() : items}
			renderBody={bodyRender}
			{...handlers}
		/>
	));

const statusText = (root: ParentNode): string | undefined =>
	root.querySelector('[role="status"]')?.textContent ?? undefined;

/** no-throw-statements bans `throw`; a malformed escape raises the closest synchronous exception. */
const throwSync = (message: string): void => {
	decodeURIComponent(`%${message}`);
};

/** Deleting is opt-in per comment; the delete tests mark every live comment deletable. */
const deletable = (items: readonly CommentItem<string>[]): CommentItem<string>[] =>
	items.map((item) =>
		item.deleted === true
			? item
			: { ...item, canDelete: true, replies: item.replies === undefined ? undefined : deletable(item.replies) },
	);

describe("CommentThread: reply box, focus and drafts", () => {
	test("Reply opens the box focused with the caret at the end; Reply again returns to it", () => {
		const screen = mount(nested(), { onReply: sendFake().onReply });
		const mayaButton = replyButton(screen.container, "maya");
		fireEvent.click(mayaButton);
		const field = textareaIn(itemOf(screen.container, "maya"));
		expect(document.activeElement).toBe(field);
		expect(field.selectionStart).toBe(0);
		fireEvent.input(field, { target: { value: "4:15 works for me" } });
		// Pressing Reply again returns to the open box, caret at the end, text kept.
		fireEvent.click(mayaButton);
		expect(document.activeElement).toBe(field);
		expect(field.value).toBe("4:15 works for me");
		expect(field.selectionStart).toBe(field.value.length);
	});

	test("Cancel discards the draft and returns focus to the button that opened the box", () => {
		const screen = mount(nested(), { onReply: sendFake().onReply });
		fireEvent.click(replyButton(screen.container, "maya"));
		const field = textareaIn(itemOf(screen.container, "maya"));
		fireEvent.input(field, { target: { value: "typed" } });
		fireEvent.click(buttonIn(itemOf(screen.container, "maya"), ".comment-thread-cancel"));
		expect(document.activeElement).toBe(replyButton(screen.container, "maya"));
		// Reopening starts from a clean box: only Cancel or a successful send discards a draft.
		fireEvent.click(replyButton(screen.container, "maya"));
		expect(textareaIn(itemOf(screen.container, "maya")).value).toBe("");
	});

	test("refresh while typing: fresh item objects plus a new sibling keep the textarea node, focus, text and selection", () => {
		const [items, setItems] = createSignal<CommentItem<string>[]>(nested(), { ownedWrite: true });
		const screen = mount(items, { onReply: sendFake().onReply });
		fireEvent.click(replyButton(screen.container, "maya"));
		const field = textareaIn(itemOf(screen.container, "maya"));
		const articleBefore = article(screen.container, "maya");
		fireEvent.input(field, { target: { value: "draft text" } });
		field.setSelectionRange(5, 9);
		// The app refreshes: every object is replaced and a sibling joins.
		setItems([
			live("maya", "Maya Chen", "Can the same person hold two seats?", {
				replies: [
					live("tom", "Tom Ellis", "Yes, on a single booking.", { replies: [ana()] }),
					live("sam", "Sam Patel", "We hit this on mobile too."),
				],
			}),
			live("lena", "Lena Park", "Is there parking?"),
			live("newcomer", "Noah Reed", "A new top-level comment."),
		]);
		flush();
		const fieldAfter = textareaIn(itemOf(screen.container, "maya"));
		expect(fieldAfter).toBe(field);
		expect(article(screen.container, "maya")).toBe(articleBefore);
		expect(document.activeElement).toBe(field);
		expect(field.value).toBe("draft text");
		expect(field.selectionStart).toBe(5);
		expect(field.selectionEnd).toBe(9);
	});

	test("a parent deleted mid-draft keeps the box and the text", () => {
		const [items, setItems] = createSignal<CommentItem<string>[]>(nested(), { ownedWrite: true });
		const screen = mount(items, { onReply: sendFake().onReply });
		fireEvent.click(replyButton(screen.container, "maya"));
		const field = textareaIn(itemOf(screen.container, "maya"));
		fireEvent.input(field, { target: { value: "still here" } });
		setItems([
			gone("maya", [
				live("tom", "Tom Ellis", "Yes, on a single booking.", { replies: [ana()] }),
				live("sam", "Sam Patel", "We hit this on mobile too."),
			]),
			live("lena", "Lena Park", "Is there parking?"),
		]);
		flush();
		const fieldAfter = textareaIn(itemOf(screen.container, "maya"));
		expect(fieldAfter).toBe(field);
		expect(field.value).toBe("still here");
	});

	test("a parent removed entirely keeps the draft, rehomed at the thread's end", async () => {
		const fake = sendFake();
		const [items, setItems] = createSignal<CommentItem<string>[]>(nested(), { ownedWrite: true });
		const screen = mount(items, { onReply: fake.onReply });
		fireEvent.click(replyButton(screen.container, "tom"));
		const field = textareaIn(itemOf(screen.container, "tom"));
		fireEvent.input(field, { target: { value: "kept draft" } });
		setItems([
			live("maya", "Maya Chen", "Can the same person hold two seats?"),
			live("lena", "Lena Park", "Is there parking?"),
		]);
		flush();
		await drain();
		const orphanBox = screen.container.querySelector(".comment-thread-orphan");
		expect(orphanBox).not.toBeNull();
		expect(textareaIn(orphanBox as HTMLElement).value).toBe("kept draft");
		// Focus follows the box to its new place.
		expect(document.activeElement === textareaIn(orphanBox as HTMLElement)).toBe(true);
		// The send still carries the comment the user answered (the snapshot from open time).
		fireEvent.click(buttonIn(orphanBox as HTMLElement, ".comment-thread-send"));
		await Promise.resolve();
		flush();
		expect(fake.calls).toEqual([{ parent: "tom", text: "kept draft" }]);
		fake.settle();
		await drain();
		expect(screen.container.querySelectorAll(".comment-thread-orphan textarea")).toHaveLength(0);
	});

	test("a collapsed branch keeps the draft", () => {
		const screen = mount(nested(), { onReply: sendFake().onReply });
		fireEvent.click(replyButton(screen.container, "tom"));
		const field = textareaIn(itemOf(screen.container, "tom"));
		fireEvent.input(field, { target: { value: "deep draft" } });
		// Collapse Maya's branch: Tom's row hides inside it.
		fireEvent.click(buttonIn(article(screen.container, "maya"), ".comment-thread-foot"));
		const replies =
			buttonIn(article(screen.container, "maya"), ".comment-thread-foot").getAttribute("aria-controls") ?? "";
		expect(screen.container.querySelector(`ol[id="${replies}"]`)?.hasAttribute("hidden")).toBe(true);
		// Expand again: the draft is exactly where it was.
		fireEvent.click(buttonIn(article(screen.container, "maya"), ".comment-thread-foot"));
		expect(textareaIn(itemOf(screen.container, "tom")).value).toBe("deep draft");
	});

	test("opening a second Reply keeps the first box's text; a blank one yields", () => {
		const screen = mount(nested(), { onReply: sendFake().onReply });
		fireEvent.click(replyButton(screen.container, "maya"));
		fireEvent.input(textareaIn(itemOf(screen.container, "maya")), { target: { value: "first" } });
		fireEvent.click(replyButton(screen.container, "lena"));
		expect(textareaIn(itemOf(screen.container, "maya")).value).toBe("first");
		expect(textareaIn(itemOf(screen.container, "lena")).value).toBe("");
		// A blank idle box closes when a third opens.
		fireEvent.click(replyButton(screen.container, "tom"));
		expect(article(screen.container, "lena").querySelector("textarea")).toBeNull();
		expect(textareaIn(itemOf(screen.container, "maya")).value).toBe("first");
	});
});

describe("CommentThread: sending", () => {
	test("two clicks before a flush send once", async () => {
		const fake = sendFake();
		const screen = mount(nested(), { onReply: fake.onReply });
		fireEvent.click(replyButton(screen.container, "maya"));
		// Native clicks: fireEvent would flush in between and the disabled button would hide the guard.
		typeIn(itemOf(screen.container, "maya"), "  twice\n");
		const send = buttonIn(itemOf(screen.container, "maya"), ".comment-thread-send");
		send.click();
		expect(send.disabled).toBe(false);
		send.click();
		await drain();
		expect(fake.calls).toHaveLength(1);
		expect(fake.calls[0]).toEqual({ parent: "maya", text: "  twice\n" });
	});

	test("a synchronous throw counts as a failed send", async () => {
		const screen = mount(nested(), {
			onReply: (parent, body) => {
				throwSync(`${parent.id} ${body}`);
			},
		});
		fireEvent.click(replyButton(screen.container, "maya"));
		typeIn(itemOf(screen.container, "maya"));
		fireEvent.click(buttonIn(itemOf(screen.container, "maya"), ".comment-thread-send"));
		await drain();
		const alert = screen.container.querySelector('[role="alert"]');
		expect(alert?.textContent).toBe("Not sent. Your draft is still here.");
		expect(textareaIn(itemOf(screen.container, "maya")).value).toBe("a reply");
	});

	test("a blank reply does not send: Send is disabled and focus stays in the box", async () => {
		const fake = sendFake();
		const screen = mount(nested(), { onReply: fake.onReply });
		fireEvent.click(replyButton(screen.container, "maya"));
		const item = itemOf(screen.container, "maya");
		const field = textareaIn(item);
		const send = buttonIn(item, ".comment-thread-send");
		for (const value of ["", "   ", " \n\t "]) {
			typeIn(item, value);
			expect(send.disabled).toBe(true);
			send.click();
			await drain();
			expect(document.activeElement === field).toBe(true);
			expect(field.value).toBe(value);
		}
		expect(fake.calls).toHaveLength(0);
		typeIn(item, " a ");
		expect(send.disabled).toBe(false);
		expect(document.activeElement === field).toBe(true);
	});

	test("a blank new comment does not send", async () => {
		const posted: string[] = [];
		const screen = mount(nested(), {
			onComment: (body) => {
				posted.push(body);
			},
		});
		fireEvent.click(buttonIn(screen.container, ".comment-thread-add"));
		typeIn(screen.container, "  \n ");
		const send = buttonIn(screen.container, ".comment-thread-send");
		expect(send.disabled).toBe(true);
		send.click();
		await drain();
		expect(posted).toEqual([]);
	});

	test("opening a box inside a closed section counts it as opened, so narrowing keeps the box", () => {
		const screen = mount(nested(), { onReply: sendFake().onReply });
		const continueButton = buttonIn(article(screen.container, "ana"), ".comment-thread-continue");
		fireEvent.click(replyButton(screen.container, "tom-2"));
		expect(continueButton.getAttribute("aria-expanded")).toBe("true");
		// The comment's own replies are not opened: the box sits above them.
		fireEvent.click(replyButton(screen.container, "ana"));
		expect(document.activeElement === textareaIn(itemOf(screen.container, "ana"))).toBe(true);
	});

	test("a focused menu item survives a refresh that returns fresh action objects", () => {
		const [items, setItems] = createSignal<CommentItem<string>[]>(nested(), { ownedWrite: true });
		const screen = mount(items, {
			actions: () => [{ label: "Copy link", onSelect: () => undefined }],
		});
		fireEvent.click(buttonIn(article(screen.container, "lena"), ".comment-thread-more"));
		const item = within(screen.baseElement).getByRole("menuitem", { name: "Copy link" });
		item.focus();
		setItems(nested());
		flush();
		expect(within(screen.baseElement).getByRole("menuitem", { name: "Copy link" }) === item).toBe(true);
	});

	test("a rejected send keeps the text, links the alert and focuses Retry; a Retry resolves", async () => {
		const fake = sendFake();
		const screen = mount(nested(), { onReply: fake.onReply });
		fireEvent.click(replyButton(screen.container, "maya"));
		const field = textareaIn(itemOf(screen.container, "maya"));
		fireEvent.input(field, { target: { value: "4:15 works" } });
		fireEvent.click(buttonIn(itemOf(screen.container, "maya"), ".comment-thread-send"));
		// The handler runs on the next microtask; let it start before settling.
		await Promise.resolve();
		flush();
		// Sending: focus parked on the field before the button disabled, Cancel hidden, read-only.
		expect(document.activeElement).toBe(field);
		expect(field.readOnly).toBe(true);
		expect(itemOf(screen.container, "maya").querySelector(".comment-thread-cancel")).toBeNull();
		const sendButton = buttonIn(itemOf(screen.container, "maya"), ".comment-thread-send");
		expect(sendButton.hasAttribute("disabled")).toBe(true);
		expect(sendButton.getAttribute("aria-label")).toBe("Send reply");
		expect(itemOf(screen.container, "maya").querySelector(".comment-thread-sending")?.textContent).toBe("Sending…");

		fake.fail();
		await drain();
		expect(field.value).toBe("4:15 works");
		expect(field.readOnly).toBe(false);
		const alert = itemOf(screen.container, "maya").querySelector<HTMLElement>(".comment-thread-alert");
		expect(alert?.textContent).toBe("Not sent. Your draft is still here.");
		const describedBy = field.getAttribute("aria-describedby");
		expect(describedBy !== null && alert !== null && describedBy === alert.id).toBe(true);
		expect(document.activeElement).toBe(sendButton);
		expect(sendButton.textContent).toContain("Retry");
	});

	test("a retried send that resolves closes the box, focuses the opener and announces it", async () => {
		let current: ReturnType<typeof deferred> | undefined;
		const calls: string[] = [];
		const screen = render(() => (
			<CommentThread
				label="Thread"
				items={nested()}
				renderBody={bodyRender}
				onReply={(_parent, body) => {
					calls.push(body);
					current = deferred();
					return current.promise;
				}}
			/>
		));
		fireEvent.click(replyButton(screen.container, "maya"));
		fireEvent.input(textareaIn(itemOf(screen.container, "maya")), { target: { value: "first try" } });
		fireEvent.click(buttonIn(itemOf(screen.container, "maya"), ".comment-thread-send"));
		await Promise.resolve();
		flush();
		current?.fail();
		await drain();
		fireEvent.click(buttonIn(itemOf(screen.container, "maya"), ".comment-thread-send"));
		await Promise.resolve();
		flush();
		expect(calls).toEqual(["first try", "first try"]);
		current?.settle();
		await drain();
		expect(article(screen.container, "maya").querySelector("textarea")).toBeNull();
		expect(document.activeElement).toBe(replyButton(screen.container, "maya"));
		expect(statusText(screen.container)).toBe("Reply sent.");
	});

	test("focus elsewhere when a send settles stays elsewhere", async () => {
		const fake = sendFake();
		const screen = mount(nested(), { onReply: fake.onReply });
		fireEvent.click(replyButton(screen.container, "maya"));
		typeIn(itemOf(screen.container, "maya"));
		fireEvent.click(buttonIn(itemOf(screen.container, "maya"), ".comment-thread-send"));
		await Promise.resolve();
		flush();
		const other = replyButton(screen.container, "lena");
		other.focus();
		fake.settle();
		await drain();
		expect(document.activeElement).toBe(other);
		expect(article(screen.container, "maya").querySelector("textarea")).toBeNull();
	});
});

describe("CommentThread: add comment", () => {
	test("the Add button is absent without onComment, present after the last comment otherwise", () => {
		const without = mount(nested());
		expect(without.container.querySelector(".comment-thread-add")).toBeNull();
		cleanup();
		const withComment = mount(nested(), { onComment: () => undefined });
		const add = buttonIn(withComment.container, ".comment-thread-add");
		// It sits after the last comment in reading order.
		const lastArticle = withComment.container.querySelector("article[data-comment-id]:last-of-type");
		expect(lastArticle === null).toBe(false);
		expect((lastArticle as HTMLElement).compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	test("the box replaces the button; Cancel or a post brings it back, focused", async () => {
		let box: ReturnType<typeof deferred> | undefined;
		const posted: string[] = [];
		const [items, setItems] = createSignal<CommentItem<string>[]>(nested(), { ownedWrite: true });
		const screen = render(() => (
			<CommentThread
				label="Thread"
				items={items()}
				renderBody={bodyRender}
				onComment={(body) => {
					posted.push(body);
					setItems([...items(), live("new", "Ada Lovelace", body)]);
					box = deferred();
					return box.promise;
				}}
			/>
		));
		fireEvent.click(buttonIn(screen.container, ".comment-thread-add"));
		expect(screen.container.querySelector(".comment-thread-add")).toBeNull();
		const field = textareaIn(screen.container);
		fireEvent.input(field, { target: { value: "first post" } });
		fireEvent.click(buttonIn(screen.container, ".comment-thread-send"));
		await Promise.resolve();
		flush();
		box?.settle();
		await drain();
		expect(posted).toEqual(["first post"]);
		expect(document.activeElement).toBe(buttonIn(screen.container, ".comment-thread-add"));
		expect(statusText(screen.container)).toBe("Comment posted.");
		expect(items().length).toBe(3);
	});

	test("the same holds when the thread was empty and the first comment arrives", async () => {
		const [items, setItems] = createSignal<CommentItem<string>[]>([], { ownedWrite: true });
		let box: ReturnType<typeof deferred> | undefined;
		const screen = render(() => (
			<CommentThread
				label="Thread"
				items={items()}
				renderBody={bodyRender}
				onComment={(body) => {
					setItems([live("first", "Ada Lovelace", body)]);
					box = deferred();
					return box.promise;
				}}
			/>
		));
		expect(screen.container.querySelector(".empty-title")?.textContent).toBe("No comments yet");
		const addInEmpty = buttonIn(screen.container, ".comment-thread-add");
		expect(screen.container.querySelector(".empty")?.contains(addInEmpty)).toBe(true);
		fireEvent.click(addInEmpty);
		// The box replaces the whole empty state.
		expect(screen.container.querySelector(".empty")).toBeNull();
		fireEvent.input(textareaIn(screen.container), { target: { value: "hello" } });
		fireEvent.click(buttonIn(screen.container, ".comment-thread-send"));
		await Promise.resolve();
		flush();
		box?.settle();
		await drain();
		expect(document.activeElement).toBe(buttonIn(screen.container, ".comment-thread-add"));
		expect(screen.container.querySelector(".empty")).toBeNull();
		expect(statusText(screen.container)).toBe("Comment posted.");
	});

	test("Cancel of the add box returns focus to the Add button", () => {
		const screen = mount(nested(), { onComment: () => undefined });
		fireEvent.click(buttonIn(screen.container, ".comment-thread-add"));
		fireEvent.click(buttonIn(screen.container, ".comment-thread-cancel"));
		expect(document.activeElement).toBe(buttonIn(screen.container, ".comment-thread-add"));
		expect(screen.container.querySelector("textarea")).toBeNull();
	});
});

describe("CommentThread: who answers whom", () => {
	test("every reply inside an opened section says Replying to, and so does the next reply after it", () => {
		const screen = mount(nested(), { onReply: sendFake().onReply });
		const targets = (id: string) =>
			article(screen.container, id).querySelector(".comment-thread-target")?.textContent ?? null;
		// The section starts closed (the internal state); the built-in lines are present at their levels.
		expect(targets("tom-2")).toBe("Replying to Ana Díaz");
		expect(targets("alexandra")).toBe("Replying to Tom Ellis");
		// With the section closed, the reply after it shows nothing...
		expect(targets("sam")).toBeNull();
		// ...and a top-level comment never does.
		expect(targets("lena")).toBeNull();
		expect(targets("maya")).toBeNull();

		// Open the section: Sam now names his own parent too.
		fireEvent.click(buttonIn(article(screen.container, "ana"), ".comment-thread-continue"));
		expect(targets("sam")).toBe("Replying to Maya Chen");
		expect(targets("tom")).toBeNull();
	});

	test("a deleted parent reads 'Replying to a deleted comment' and keeps its replies reachable", () => {
		const screen = mount([
			live("maya", "Maya Chen", "root", { replies: [gone("gone", [live("child", "Ana Díaz", "still here")])] }),
		]);
		const deletedArticle = article(screen.container, "gone");
		expect(deletedArticle.querySelector(".comment-thread-author")).toBeNull();
		expect(deletedArticle.textContent).toContain("Comment deleted");
		expect(article(screen.container, "child").textContent).toContain("still here");
	});

	test("articles are named by author and parent", () => {
		const screen = mount(nested(), { onReply: sendFake().onReply });
		expect(article(screen.container, "maya").getAttribute("aria-label")).toBe("Comment by Maya Chen");
		expect(article(screen.container, "tom-2").getAttribute("aria-label")).toBe("Reply by Tom Ellis to Ana Díaz");
		expect(article(screen.container, "sam").getAttribute("aria-label")).toBe("Reply by Sam Patel to Maya Chen");
	});

	test("app text renders as text, never as HTML", () => {
		const screen = mount([live("x", "<script>alert(1)</script>", "<b>bold & </b>")]);
		expect(screen.container.querySelector("script")).toBeNull();
		const name = article(screen.container, "x").querySelector(".comment-thread-author");
		expect(name !== null && name.textContent === "<script>alert(1)</script>").toBe(true);
		expect(article(screen.container, "x").textContent).toContain("<b>bold & </b>");
	});
});

describe("CommentThread: collapse, sections and focus", () => {
	test("controlled collapsed: a parent that ignores the change keeps the branch closed", () => {
		const changes: string[][] = [];
		const screen = mount(nested(), {
			collapsed: ["maya"],
			onCollapsedChange: (ids) => changes.push(ids),
		});
		const mayaArticle = article(screen.container, "maya");
		const foot = buttonIn(mayaArticle, ".comment-thread-foot");
		const repliesId = () => foot.getAttribute("aria-controls") ?? "";
		expect(foot.getAttribute("aria-expanded")).toBe("false");
		expect(screen.container.querySelector(`ol[id="${repliesId()}"]`)?.hasAttribute("hidden")).toBe(true);
		fireEvent.click(foot);
		expect(changes).toEqual([[]]);
		// The app ignored the change: the branch stays closed and the button unchanged.
		expect(foot.getAttribute("aria-expanded")).toBe("false");
		expect(screen.container.querySelector(`ol[id="${repliesId()}"]`)?.hasAttribute("hidden")).toBe(true);
	});

	test("Hide or Show replies and Continue thread keep focus on their buttons", () => {
		const screen = mount(nested(), { onReply: sendFake().onReply, defaultCollapsed: ["ana"] });
		const mayaFoot = buttonIn(article(screen.container, "maya"), ".comment-thread-foot");
		// A real click focuses the button first (happy-dom's synthetic click does not).
		mayaFoot.focus();
		fireEvent.click(mayaFoot);
		expect(document.activeElement).toBe(mayaFoot);
		const continueButton = buttonIn(article(screen.container, "ana"), ".comment-thread-continue");
		continueButton.focus();
		fireEvent.click(continueButton);
		expect(document.activeElement).toBe(continueButton);
	});

	test("replying to a comment with a closed section opens that section after sending", async () => {
		const fake = sendFake();
		const screen = mount(nested(), { onReply: fake.onReply, defaultCollapsed: ["ana"] });
		const continueButton = buttonIn(article(screen.container, "ana"), ".comment-thread-continue");
		expect(continueButton.getAttribute("aria-expanded")).toBe("false");
		// The section's rows exist in the DOM even closed, so the Reply is reachable.
		fireEvent.click(replyButton(screen.container, "tom-2"));
		typeIn(itemOf(screen.container, "tom-2"));
		fireEvent.click(buttonIn(itemOf(screen.container, "tom-2"), ".comment-thread-send"));
		await Promise.resolve();
		flush();
		fake.settle();
		await drain();
		expect(continueButton.getAttribute("aria-expanded")).toBe("true");
		const list = screen.container.querySelector(`ol[id="${String(continueButton.getAttribute("aria-controls"))}"]`);
		expect(list?.hasAttribute("hidden")).toBe(false);
	});

	test("an opened section ends with a second Back to thread: it closes the section and focuses the first button", () => {
		const screen = mount(nested(), { onReply: sendFake().onReply, defaultCollapsed: ["ana"] });
		const continueButton = buttonIn(article(screen.container, "ana"), ".comment-thread-continue");
		fireEvent.click(continueButton);
		expect(continueButton.getAttribute("aria-expanded")).toBe("true");
		const backItems = [...screen.container.querySelectorAll(".comment-thread-back-item")];
		expect(backItems).toHaveLength(1);
		const back = buttonIn(backItems[0] ?? screen.container, ".comment-thread-back");
		expect(back.textContent).toBe("Back to thread");
		fireEvent.click(back);
		expect(continueButton.getAttribute("aria-expanded")).toBe("false");
		expect(document.activeElement).toBe(continueButton);
	});

	test("two threads on one page do not cross ids or focus", () => {
		const screen = render(() => (
			<>
				<CommentThread label="First" items={nested()} renderBody={bodyRender} onReply={sendFake().onReply} />
				<CommentThread label="Second" items={nested()} renderBody={bodyRender} onReply={sendFake().onReply} />
			</>
		));
		const threads = [...screen.container.querySelectorAll(".comment-thread")];
		expect(threads).toHaveLength(2);
		const firstFoot = buttonIn(threads[0] ?? screen.container, ".comment-thread-foot");
		const secondFoot = buttonIn(threads[1] ?? screen.container, ".comment-thread-foot");
		const firstId = firstFoot.getAttribute("aria-controls") ?? "";
		const secondId = secondFoot.getAttribute("aria-controls") ?? "";
		expect(firstId).not.toBe(secondId);
		expect(screen.container.querySelector(`ol[id="${firstId}"]`)).not.toBeNull();
		expect(screen.container.querySelector(`ol[id="${secondId}"]`)).not.toBeNull();
		const second = threads[1] as HTMLElement;
		const reply = replyButton(second, "maya");
		fireEvent.click(reply);
		expect(document.activeElement === textareaIn(second)).toBe(true);
		expect((threads[0] as HTMLElement).querySelector("textarea") === null).toBe(true);
		fireEvent.click(buttonIn(second, ".comment-thread-cancel"));
		expect(document.activeElement === reply).toBe(true);
		// Each thread's own elements answer the other's lookups.
		expect((threads[0] as HTMLElement).querySelector(`ol[id="${firstId}"]`)).not.toBeNull();
		expect((threads[0] as HTMLElement).querySelector(`ol[id="${secondId}"]`)).toBeNull();
	});

	test("an empty-string id works as a comment id", () => {
		const screen = mount([live("", "Ada Lovelace", "root")], { onReply: sendFake().onReply });
		const entry = screen.container.querySelector('article[data-comment-id=""]');
		expect(entry).not.toBeNull();
		fireEvent.click(buttonIn(entry as HTMLElement, ".comment-thread-reply"));
		expect(document.activeElement).toBe(textareaIn(itemOf(screen.container, "")));
	});
});

describe("CommentThread: deleting", () => {
	const deleteSetup = (
		items: readonly CommentItem<string>[],
		remove: (current: CommentItem<string>[], id: string) => CommentItem<string>[],
	) => {
		let box: ReturnType<typeof deferred> | undefined;
		const [itemsSignal, setItems] = createSignal<CommentItem<string>[]>(deletable([...items]), { ownedWrite: true });
		const screen = render(() => (
			<CommentThread
				label="Thread"
				items={deletable(itemsSignal())}
				renderBody={bodyRender}
				onDelete={(comment) => {
					setItems(remove(itemsSignal(), comment.id));
					box = deferred();
					return box.promise;
				}}
			/>
		));
		return { screen, setItems, park: () => (box = deferred()), settle: () => box?.settle() };
	};

	const openDeleteDialog = (screen: ReturnType<typeof mount>, id: string) => {
		fireEvent.click(buttonIn(article(screen.container, id), ".comment-thread-more"));
		fireEvent.click(within(screen.baseElement).getByRole("menuitem", { name: "Delete comment…" }));
	};

	test("Delete chosen lands on the dialog's Cancel; cancelling returns to More", () => {
		const { screen } = deleteSetup(nested(), (current) => current);
		openDeleteDialog(screen, "lena");
		expect(document.activeElement).toBe(within(screen.baseElement).getByRole("button", { name: "Cancel" }));
		fireEvent.click(within(screen.baseElement).getByRole("button", { name: "Cancel" }));
		expect(document.activeElement).toBe(buttonIn(article(screen.container, "lena"), ".comment-thread-more"));
		expect(within(screen.baseElement).queryByRole("alertdialog")).toBeNull();
	});

	test("the dialog says Replies stay in place only when there are replies", () => {
		const { screen } = deleteSetup(nested(), (current) => current);
		openDeleteDialog(screen, "lena");
		expect(within(screen.baseElement).queryByText("Replies stay in place.")).toBeNull();
		cleanup();
		const withReplies = deleteSetup(nested(), (current) => current);
		openDeleteDialog(withReplies.screen, "tom");
		expect(within(withReplies.screen.baseElement).queryByText("Replies stay in place.")).not.toBeNull();
	});

	test("delete succeeds: the same article takes focus, now reading Comment deleted", async () => {
		const { screen, settle } = deleteSetup(nested(), (current, id) =>
			current.map((item) => (item.id === id ? gone(id) : item)),
		);
		openDeleteDialog(screen, "lena");
		fireEvent.click(within(screen.baseElement).getByRole("button", { name: "Delete" }));
		await Promise.resolve();
		flush();
		settle();
		await drain();
		const entry = article(screen.container, "lena");
		expect(entry.textContent).toContain("Comment deleted");
		expect(entry.querySelector(".comment-thread-author")).toBeNull();
		expect(document.activeElement).toBe(entry);
		expect(within(screen.baseElement).queryByRole("alertdialog")).toBeNull();
	});

	test("deleting a removed leaf moves focus to the parent's article", async () => {
		const { screen, settle } = deleteSetup(nested(), (current, id) =>
			current.map((item) =>
				item.id === "maya" && item.deleted !== true
					? { ...item, replies: (item.replies ?? []).filter((reply) => reply.id !== id) }
					: item,
			),
		);
		openDeleteDialog(screen, "sam");
		fireEvent.click(within(screen.baseElement).getByRole("button", { name: "Delete" }));
		await Promise.resolve();
		flush();
		settle();
		await drain();
		expect(screen.container.querySelector('article[data-comment-id="sam"]') === null).toBe(true);
		expect(document.activeElement).toBe(article(screen.container, "maya"));
	});

	test("deleting the last comment focuses the thread", async () => {
		const { screen, settle } = deleteSetup([live("only", "Ada Lovelace", "one")], (current, id) =>
			current.filter((item) => item.id !== id),
		);
		openDeleteDialog(screen, "only");
		fireEvent.click(within(screen.baseElement).getByRole("button", { name: "Delete" }));
		await Promise.resolve();
		flush();
		settle();
		await drain();
		expect(document.activeElement).toBe(screen.container.querySelector(".comment-thread"));
		expect(screen.container.querySelector("article")).toBeNull();
	});
});

describe("CommentThread: edges", () => {
	const caption = (root: ParentNode, id: string): string | undefined =>
		itemOf(root, id).querySelector(".comment-thread-editor label")?.textContent ?? undefined;

	const guidesOf = (root: ParentNode, id: string): string[] =>
		[...(article(root, id).parentElement?.querySelectorAll(".tree-guides > span") ?? [])].map((span) => span.className);

	test("the box is captioned with the comment being answered, and labels its field", () => {
		const [items, setItems] = createSignal<CommentItem<string>[]>(nested(), { ownedWrite: true });
		const screen = mount(items, { onReply: sendFake().onReply });
		fireEvent.click(replyButton(screen.container, "maya"));
		expect(caption(screen.container, "maya")).toBe("Replying to Maya Chen");
		const label = itemOf(screen.container, "maya").querySelector("label");
		expect(label?.htmlFor === textareaIn(itemOf(screen.container, "maya")).id).toBe(true);
		setItems([gone("maya", [live("sam", "Sam Patel", "still")])]);
		flush();
		expect(caption(screen.container, "maya")).toBe("Replying to a deleted comment");
	});

	test("elbows follow the row's own place among its siblings, also after a sibling arrives", () => {
		const [items, setItems] = createSignal<CommentItem<string>[]>(nested(), { ownedWrite: true });
		const screen = mount(items);
		expect(guidesOf(screen.container, "tom")).toEqual(["tree-guide-tee"]);
		expect(guidesOf(screen.container, "sam")).toEqual(["tree-guide-corner"]);
		expect(guidesOf(screen.container, "ana")).toEqual(["tree-guide-line", "tree-guide-corner"]);
		setItems([
			live("maya", "Maya Chen", "root", {
				replies: [
					live("tom", "Tom Ellis", "first", { replies: [ana()] }),
					live("sam", "Sam Patel", "second"),
					live("noah", "Noah Reed", "third"),
				],
			}),
		]);
		flush();
		expect(guidesOf(screen.container, "sam")).toEqual(["tree-guide-tee"]);
		expect(guidesOf(screen.container, "noah")).toEqual(["tree-guide-corner"]);
	});

	test("Continue thread reopens a collapsed branch: it is the only toggle on a phone", () => {
		const screen = mount(nested(), { defaultCollapsed: ["ana"] });
		const continueButton = buttonIn(article(screen.container, "ana"), ".comment-thread-continue");
		fireEvent.click(continueButton);
		const list = screen.container.querySelector(`ol[id="${String(continueButton.getAttribute("aria-controls"))}"]`);
		expect(continueButton.getAttribute("aria-expanded")).toBe("true");
		expect(list?.hasAttribute("hidden")).toBe(false);
	});

	test("a reply that creates a new section opens it", async () => {
		const [items, setItems] = createSignal<CommentItem<string>[]>(
			[
				live("a", "Ada", "root", {
					replies: [live("b", "Bea", "one", { replies: [live("c", "Cy", "two")] })],
				}),
			],
			{ ownedWrite: true },
		);
		const screen = mount(items, {
			onReply: () => {
				setItems([
					live("a", "Ada", "root", {
						replies: [
							live("b", "Bea", "one", { replies: [live("c", "Cy", "two", { replies: [live("d", "Di", "new")] })] }),
						],
					}),
				]);
				return Promise.resolve();
			},
		});
		fireEvent.click(replyButton(screen.container, "c"));
		typeIn(itemOf(screen.container, "c"));
		fireEvent.click(buttonIn(itemOf(screen.container, "c"), ".comment-thread-send"));
		await drain();
		const continueButton = buttonIn(article(screen.container, "c"), ".comment-thread-continue");
		expect(continueButton.getAttribute("aria-expanded")).toBe("true");
	});

	test("focus elsewhere when a send fails stays elsewhere", async () => {
		const fake = sendFake();
		const screen = mount(nested(), { onReply: fake.onReply });
		fireEvent.click(replyButton(screen.container, "maya"));
		typeIn(itemOf(screen.container, "maya"));
		fireEvent.click(buttonIn(itemOf(screen.container, "maya"), ".comment-thread-send"));
		await drain();
		const other = replyButton(screen.container, "lena");
		other.focus();
		fake.fail();
		await drain();
		expect(document.activeElement === other).toBe(true);
	});

	test("removing every comment keeps the box being typed in", async () => {
		const [items, setItems] = createSignal<CommentItem<string>[]>(nested(), { ownedWrite: true });
		const screen = mount(items, { onReply: sendFake().onReply });
		fireEvent.click(replyButton(screen.container, "maya"));
		fireEvent.input(textareaIn(screen.container), { target: { value: "not lost" } });
		setItems([]);
		await drain();
		expect(textareaIn(screen.container).value).toBe("not lost");
		expect(document.activeElement === textareaIn(screen.container)).toBe(true);
	});

	test("cancelling the first comment brings the empty state back with its button focused", () => {
		const screen = mount([], { onComment: () => undefined });
		fireEvent.click(buttonIn(screen.container, ".comment-thread-add"));
		fireEvent.click(buttonIn(screen.container, ".comment-thread-cancel"));
		expect(screen.container.querySelector(".empty") === null).toBe(false);
		expect(document.activeElement === buttonIn(screen.container, ".comment-thread-add")).toBe(true);
	});

	test("reply() from the menu leaves focus in the box; Cancel returns it to More", async () => {
		const actions: CommentAction[] = [
			{
				label: "Quote in reply",
				onSelect: (reply) => {
					reply("> quote ");
				},
			},
		];
		const screen = mount(nested(), { onReply: sendFake().onReply, actions: () => actions });
		const more = buttonIn(article(screen.container, "maya"), ".comment-thread-more");
		fireEvent.click(more);
		fireEvent.click(within(screen.baseElement).getByRole("menuitem", { name: "Quote in reply" }));
		await drain();
		expect(document.activeElement === textareaIn(itemOf(screen.container, "maya"))).toBe(true);
		fireEvent.click(buttonIn(itemOf(screen.container, "maya"), ".comment-thread-cancel"));
		expect(document.activeElement === more).toBe(true);
	});

	test("reply() opens nothing where replying isn't possible", () => {
		const actions: CommentAction[] = [
			{
				label: "Quote in reply",
				onSelect: (reply) => {
					reply("> quote ");
				},
			},
		];
		const screen = mount(nested(), { actions: () => actions });
		fireEvent.click(buttonIn(article(screen.container, "maya"), ".comment-thread-more"));
		fireEvent.click(within(screen.baseElement).getByRole("menuitem", { name: "Quote in reply" }));
		expect(screen.container.querySelector("textarea") === null).toBe(true);
	});

	test("a refresh with the same body does not run renderBody again", () => {
		const rendered: string[] = [];
		const [items, setItems] = createSignal<CommentItem<string>[]>([live("a", "Ada", "same")], { ownedWrite: true });
		render(() => (
			<CommentThread
				label="Thread"
				items={items()}
				renderBody={(body: string) => {
					rendered.push(body);
					return <p>{body}</p>;
				}}
			/>
		));
		setItems([live("a", "Ada", "same"), live("b", "Bea", "other")]);
		flush();
		expect(rendered).toEqual(["same", "other"]);
	});

	test("toggle names start with the visible words and count one reply in the singular", () => {
		const screen = mount(nested(), { defaultCollapsed: ["tom-2"] });
		expect(buttonIn(article(screen.container, "tom-2"), ".comment-thread-foot").textContent).toBe(
			"Show 1 reply to Tom Ellis",
		);
		expect(buttonIn(article(screen.container, "maya"), ".comment-thread-foot").textContent).toBe(
			"Hide replies to Maya Chen",
		);
		const continueButton = buttonIn(article(screen.container, "ana"), ".comment-thread-continue");
		expect(continueButton.textContent).toBe("Continue thread · 2 replies to Ana Díaz");
		fireEvent.click(continueButton);
		expect(continueButton.textContent).toBe("Back to thread");
	});

	test("a comment id of 'new' or with spaces stays apart from the thread's own ids", () => {
		const screen = mount(
			[live("new", "Ada", "root", { replies: [live("two words", "Bea", "x")] }), live("two words 2", "Cy", "y")],
			{ onReply: sendFake().onReply, onComment: () => undefined },
		);
		fireEvent.click(buttonIn(screen.container, ".comment-thread-add"));
		fireEvent.input(textareaIn(screen.container), { target: { value: "keep" } });
		fireEvent.click(replyButton(screen.container, "new"));
		const ids = [...screen.container.querySelectorAll("textarea")].map((field) => field.id);
		expect(new Set(ids).size).toBe(2);
		expect(ids.some((id) => id.includes(" "))).toBe(false);
	});
});

describe("CommentThread: reordering keeps focus", () => {
	const pair = (): CommentItem<string>[] => [live("maya", "Maya Chen", "first"), live("lena", "Lena Park", "second")];

	// Either row may be the node Solid moves, so each is focused in turn, in both directions.
	for (const id of ["maya", "lena"]) {
		test(`a box being typed in keeps focus, text and selection when ${id}'s row is reordered`, async () => {
			const [items, setItems] = createSignal<CommentItem<string>[]>(pair(), { ownedWrite: true });
			const screen = mount(items, { onReply: sendFake().onReply });
			fireEvent.click(replyButton(screen.container, id));
			typeIn(itemOf(screen.container, id), "half a thought");
			const field = textareaIn(itemOf(screen.container, id));
			field.setSelectionRange(2, 6);
			for (const order of [pair().toReversed(), pair()]) {
				setItems(order);
				await drain();
				expect(textareaIn(itemOf(screen.container, id)) === field).toBe(true);
				expect(document.activeElement === field).toBe(true);
				expect([field.value, field.selectionStart, field.selectionEnd]).toEqual(["half a thought", 2, 6]);
			}
		});

		test(`a focused button keeps focus when ${id}'s row is reordered`, async () => {
			const [items, setItems] = createSignal<CommentItem<string>[]>(pair(), { ownedWrite: true });
			const screen = mount(items, { onReply: sendFake().onReply });
			const button = replyButton(screen.container, id);
			button.focus();
			for (const order of [pair().toReversed(), pair()]) {
				setItems(order);
				await drain();
				expect(document.activeElement === button).toBe(true);
			}
		});
	}
});

describe("CommentThread: controls follow their handlers", () => {
	test("no onReply, canReply false, no menu entries and canDelete unset each remove their control", () => {
		const screen = mount([
			live("plain", "Ada Lovelace", "no handlers at all", {
				replies: [
					live("no-reply", "Ana Díaz", "canReply false", { canReply: false, canDelete: false }),
					live("deletable", "Sam Patel", "canDelete true", { canDelete: true }),
				],
			}),
		]);
		expect(article(screen.container, "plain").querySelector(".comment-thread-reply")).toBeNull();
		expect(article(screen.container, "no-reply").querySelector(".comment-thread-reply")).toBeNull();
		expect(article(screen.container, "no-reply").querySelector(".comment-thread-more")).toBeNull();
		// canDelete true without onDelete still shows no More button.
		expect(article(screen.container, "deletable").querySelector(".comment-thread-more")).toBeNull();

		cleanup();
		const withDelete = mount([live("deletable", "Sam Patel", "deletable", { canDelete: true })], {
			onDelete: () => undefined,
		});
		expect(
			buttonIn(withDelete.container.querySelector("article") as HTMLElement, ".comment-thread-more"),
		).not.toBeNull();
	});

	test("actions join the More menu and reply() opens the box, optionally with quoted text", () => {
		const actions: CommentAction[] = [
			{
				label: "Quote in reply",
				onSelect: (reply) => {
					reply("> Maya Chen ");
				},
			},
		];
		const screen = mount(nested(), {
			onReply: sendFake().onReply,
			actions: (comment) => (comment.id === "maya" ? actions : []),
		});
		const mayaArticle = article(screen.container, "maya");
		expect(article(screen.container, "lena").querySelector(".comment-thread-more")).toBeNull();
		fireEvent.click(buttonIn(mayaArticle, ".comment-thread-more"));
		fireEvent.click(within(screen.baseElement).getByRole("menuitem", { name: "Quote in reply" }));
		const field = textareaIn(itemOf(screen.container, "maya"));
		expect(field.value).toBe("> Maya Chen ");
		// Quoting again inserts before the existing text.
		fireEvent.click(buttonIn(mayaArticle, ".comment-thread-more"));
		fireEvent.click(within(screen.baseElement).getByRole("menuitem", { name: "Quote in reply" }));
		expect(field.value).toBe("> Maya Chen > Maya Chen ");
	});

	test("renderBody re-runs per body, keyed rows survive fresh objects", () => {
		const [items, setItems] = createSignal<CommentItem<string>[]>([live("a", "Ada", "first body")], {
			ownedWrite: true,
		});
		const screen = mount(items);
		const bodyBefore = screen.container.querySelector(".comment-thread-body p");
		expect(bodyBefore?.textContent).toBe("first body");
		const articleBefore = article(screen.container, "a");
		setItems([live("a", "Ada", "second body"), live("b", "Grace", "new")]);
		flush();
		expect(article(screen.container, "a")).toBe(articleBefore);
		// The body re-rendered for the new body value; the row (and its article) did not.
		expect(articleBefore.querySelector(".comment-thread-body p")?.textContent).toBe("second body");
	});

	test("the failed message honours errorMessage", async () => {
		let current: ReturnType<typeof deferred> | undefined;
		const screen = render(() => (
			<CommentThread
				label="Thread"
				items={nested()}
				renderBody={bodyRender}
				onReply={() => {
					current = deferred();
					return current.promise;
				}}
				errorMessage={(error) => (error instanceof Error ? `Refused: ${error.message}` : "Refused.")}
			/>
		));
		fireEvent.click(replyButton(screen.container, "maya"));
		typeIn(itemOf(screen.container, "maya"));
		fireEvent.click(buttonIn(itemOf(screen.container, "maya"), ".comment-thread-send"));
		await Promise.resolve();
		flush();
		current?.fail(new Error("permission"));
		await drain();
		expect(screen.container.querySelector('[role="alert"]')?.textContent).toBe("Refused: permission");
		const sendButton = buttonIn(itemOf(screen.container, "maya"), ".comment-thread-send");
		expect(document.activeElement).toBe(sendButton);
		// A retry starts a new send; when it resolves, the box closes and the opener regains focus.
		fireEvent.click(sendButton);
		await Promise.resolve();
		flush();
		current?.settle();
		await drain();
		expect(document.activeElement).toBe(replyButton(screen.container, "maya"));
		expect(statusText(screen.container)).toBe("Reply sent.");
	});
});
