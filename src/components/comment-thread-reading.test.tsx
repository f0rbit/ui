import { afterEach, describe, expect, test } from "bun:test";
import { createSignal, flush } from "solid-js";
import { cleanup, fireEvent, render } from "../../test/solid";
import { CommentThread, type CommentItem, type CommentThreadProps, type LiveComment } from "./comment-thread";

afterEach(cleanup);

const live = (
	id: string,
	author: string,
	replies?: readonly CommentItem<string>[],
	href?: string,
): LiveComment<string> => ({
	id,
	author,
	time: { text: "2h ago", iso: "2026-12-26T10:00:00Z", href },
	body: `Body of ${id}`,
	replies,
});

const gone = (id: string, replies?: readonly CommentItem<string>[]): CommentItem<string> => ({
	id,
	deleted: true,
	replies,
});

/** maya(tom(ana(tom-2(alex))), sam), lena. Ana's replies form a narrow section. */
const talk = (): CommentItem<string>[] => [
	live("maya", "Maya Chen", [
		live("tom", "Tom Ellis", [live("ana", "Ana Díaz", [live("tom-2", "Tom Ellis", [live("alex", "Alex Berg")])])]),
		live("sam", "Sam Patel"),
	]),
	live("lena", "Lena Park"),
];

/** l0 → l10, one reply each: l2 owns a narrow section, l8 an "always" one. */
const chain = (level = 0): CommentItem<string> =>
	live(`l${String(level)}`, `Author ${String(level)}`, level < 10 ? [chain(level + 1)] : undefined);

const bodyRender = (body: string) => (
	<p>
		<a href="#source">{body}</a>
	</p>
);

const mount = (props: Partial<CommentThreadProps<string>> = {}) =>
	render(() => <CommentThread label="Thread" items={talk()} renderBody={bodyRender} collapse="comment" {...props} />);

const one = (root: ParentNode, selector: string): HTMLElement => root.querySelector(selector) as HTMLElement;

const article = (root: ParentNode, id: string): HTMLElement => one(root, `article[data-comment-id="${id}"]`);
const itemOf = (root: ParentNode, id: string): HTMLElement =>
	article(root, id).closest(".comment-thread-item") as HTMLElement;
// The first match in an article or item is the comment's own.
const toggle = (root: ParentNode, id: string): HTMLElement => one(article(root, id), ".comment-thread-toggle");
const bodyOf = (root: ParentNode, id: string): HTMLElement => one(article(root, id), ".comment-thread-body");
const continueOf = (root: ParentNode, id: string): HTMLElement => one(article(root, id), ".comment-thread-continue");
const replies = (root: ParentNode, id: string): HTMLElement =>
	one(itemOf(root, id), ":scope > .comment-thread-replies");
const shown = (el: Element | null): boolean => el !== null && el.closest("[hidden]") === null;

const reply = (root: ParentNode, id: string, value = "a reply"): HTMLTextAreaElement => {
	fireEvent.click(one(article(root, id), ".comment-thread-reply"));
	const field = one(itemOf(root, id), "textarea") as HTMLTextAreaElement;
	fireEvent.input(field, { target: { value } });
	return field;
};

const drain = async (): Promise<void> => {
	for (let pass = 0; pass < 4; pass += 1) {
		await Promise.resolve();
		flush();
	}
};

const manual = () => {
	let settleLatest!: () => void;
	let failLatest!: (reason: Error) => void;
	const onReply = () =>
		new Promise<void>((resolve, reject: (reason: Error) => void) => {
			settleLatest = resolve;
			failLatest = reject;
		});
	return {
		onReply,
		settle: () => {
			settleLatest();
		},
		fail: () => {
			failLatest(new Error("offline"));
		},
	};
};

describe("CommentThread: permalink", () => {
	test("without href the time is a bare <time>; with it, a named link holds the time", () => {
		const screen = mount({
			items: [live("plain", "Ana Díaz"), live("linked", "Sam Patel", undefined, "/item?id=2")],
		});
		expect(article(screen.container, "plain").querySelector("a.comment-thread-permalink")).toBeNull();
		const link = one(article(screen.container, "linked"), "a.comment-thread-permalink");
		expect(link.getAttribute("href")).toBe("/item?id=2");
		expect(link.getAttribute("aria-label")).toBe("2h ago, comment by Sam Patel");
		expect(one(link, "time.comment-thread-time").textContent).toBe("2h ago");
	});

	test("text overrides the link's name", () => {
		const screen = mount({
			items: [live("a", "Ada", undefined, "#a")],
			text: { permalink: (author, time) => `${author} wrote ${time}` },
		});
		expect(one(screen.container, ".comment-thread-permalink").getAttribute("aria-label")).toBe("Ada wrote 2h ago");
	});
});

describe('CommentThread: collapse="comment" controls', () => {
	test("the default mode has no byline toggle and no body id", () => {
		const screen = mount({ collapse: undefined, defaultCollapsed: ["sam", "maya"] });
		expect(screen.container.querySelector(".comment-thread-toggle")).toBeNull();
		expect(bodyOf(screen.container, "maya").hasAttribute("id")).toBe(false);
		expect(shown(bodyOf(screen.container, "maya"))).toBe(true);
		expect(screen.container.querySelector(".comment-thread-foot")).not.toBeNull();
	});

	test("the toggle counts all descendants and closes everything below the byline", () => {
		const changes: string[][] = [];
		const screen = mount({ onCollapsedChange: (ids) => changes.push(ids), onReply: () => undefined });
		expect(screen.container.querySelector(".comment-thread-foot")).toBeNull();
		const button = toggle(screen.container, "maya");
		expect(button.textContent).toBe("5 replies to Maya Chen");
		expect(toggle(screen.container, "tom-2").textContent).toBe("1 reply to Tom Ellis");
		expect(button.getAttribute("aria-expanded")).toBe("true");
		const ids = (button.getAttribute("aria-controls") ?? "").split(" ");
		expect(ids).toHaveLength(2);
		expect(ids.every((id) => screen.container.querySelector(`[id="${id}"]`) !== null)).toBe(true);
		button.focus();
		fireEvent.click(button);
		expect(changes).toEqual([["maya"]]);
		expect(document.activeElement === button).toBe(true);
		expect(button.getAttribute("aria-expanded")).toBe("false");
		expect(shown(bodyOf(screen.container, "maya"))).toBe(false);
		expect(shown(replies(screen.container, "maya"))).toBe(false);
		expect(shown(one(article(screen.container, "maya"), ".comment-thread-reply"))).toBe(true);
	});

	test("a comment without replies gets a chevron-only toggle that closes its body and Replying to line", () => {
		const screen = mount();
		const button = toggle(screen.container, "alex");
		expect(button.textContent).toBe("Comment by Alex Berg");
		expect(button.getAttribute("aria-controls")).toBe(bodyOf(screen.container, "alex").id);
		fireEvent.click(button);
		expect(shown(bodyOf(screen.container, "alex"))).toBe(false);
		expect(shown(one(article(screen.container, "alex"), ".comment-thread-target"))).toBe(false);
	});

	test("a deleted comment with replies has the toggle beside its text; without replies, none", () => {
		const screen = mount({ items: [gone("dead", [live("kid", "Ada")]), gone("leaf")], defaultCollapsed: ["leaf"] });
		const button = one(article(screen.container, "dead"), ".comment-thread-toggle");
		expect(button.parentElement?.querySelector(".comment-thread-deleted")?.textContent).toBe("Comment deleted");
		expect(button.textContent).toBe("1 reply to a deleted comment");
		expect(button.getAttribute("aria-controls")).toBe(replies(screen.container, "dead").id);
		fireEvent.click(button);
		expect(shown(replies(screen.container, "dead"))).toBe(false);
		expect(article(screen.container, "leaf").querySelector(".comment-thread-toggle")).toBeNull();
	});

	test("controlled collapsed holds closed ids and ignores nothing the app didn't change", () => {
		const changes: string[][] = [];
		const screen = mount({ collapsed: ["sam"], onCollapsedChange: (ids) => changes.push(ids) });
		fireEvent.click(toggle(screen.container, "sam"));
		expect(changes).toEqual([[]]);
		expect(toggle(screen.container, "sam").getAttribute("aria-expanded")).toBe("false");
		expect(shown(bodyOf(screen.container, "sam"))).toBe(false);
	});

	test("an empty-string id and two threads on one page keep their own ids", () => {
		const screen = render(() => (
			<>
				<CommentThread label="A" items={[live("", "Ada")]} renderBody={bodyRender} collapse="comment" />
				<CommentThread label="B" items={[live("", "Ada")]} renderBody={bodyRender} collapse="comment" />
			</>
		));
		const [first, second] = [...screen.container.querySelectorAll(".comment-thread")];
		const buttonA = one(first, ".comment-thread-toggle");
		const buttonB = one(second, ".comment-thread-toggle");
		expect(buttonA.getAttribute("aria-controls") === buttonB.getAttribute("aria-controls")).toBe(false);
		fireEvent.click(buttonB);
		expect(shown(one(second, ".comment-thread-body"))).toBe(false);
		expect(shown(one(first, ".comment-thread-body"))).toBe(true);
	});

	test("a refresh and a close and reopen keep the body and toggle nodes without re-running renderBody", () => {
		const rendered: string[] = [];
		const [items, setItems] = createSignal<CommentItem<string>[]>(talk(), { ownedWrite: true });
		const screen = render(() => (
			<CommentThread
				label="Thread"
				items={items()}
				collapse="comment"
				renderBody={(body: string) => {
					rendered.push(body);
					return <p>{body}</p>;
				}}
			/>
		));
		const body = bodyOf(screen.container, "maya").firstElementChild;
		const button = toggle(screen.container, "maya");
		button.focus();
		const count = rendered.length;
		fireEvent.click(button);
		setItems(talk());
		flush();
		fireEvent.click(button);
		expect(rendered).toHaveLength(count);
		expect(bodyOf(screen.container, "maya").firstElementChild === body).toBe(true);
		expect(toggle(screen.container, "maya") === button).toBe(true);
		expect(document.activeElement === button).toBe(true);
	});
});

describe('CommentThread: collapse="comment" focus', () => {
	test("closing a comment whose body holds focus moves focus to its toggle", () => {
		const screen = mount();
		one(bodyOf(screen.container, "sam"), "a").focus();
		// A click that doesn't take focus, as in Safari.
		fireEvent.click(toggle(screen.container, "sam"));
		expect(document.activeElement === toggle(screen.container, "sam")).toBe(true);
	});

	test("controlled collapse from outside sends focus to the outermost closed comment's toggle", () => {
		const [closed, setClosed] = createSignal<string[]>([], { ownedWrite: true });
		const screen = render(() => (
			<CommentThread
				label="Thread"
				items={talk()}
				renderBody={bodyRender}
				collapse="comment"
				collapsed={closed()}
				onReply={() => undefined}
			/>
		));
		one(article(screen.container, "alex"), ".comment-thread-reply").focus();
		setClosed(["ana", "maya"]);
		flush();
		expect(document.activeElement === toggle(screen.container, "maya")).toBe(true);
	});

	test("focus outside the closed parts stays where it is", () => {
		const [closed, setClosed] = createSignal<string[]>([], { ownedWrite: true });
		const screen = render(() => (
			<CommentThread
				label="Thread"
				items={talk()}
				renderBody={bodyRender}
				collapse="comment"
				collapsed={closed()}
				onReply={() => undefined}
			/>
		));
		const button = one(article(screen.container, "maya"), ".comment-thread-reply");
		button.focus();
		setClosed(["maya"]);
		flush();
		expect(document.activeElement === button).toBe(true);
	});

	test("an open reply box on a closing comment keeps its draft, its focus and stays on screen", () => {
		const [closed, setClosed] = createSignal<string[]>([], { ownedWrite: true });
		const screen = render(() => (
			<CommentThread
				label="Thread"
				items={talk()}
				renderBody={bodyRender}
				collapse="comment"
				collapsed={closed()}
				onReply={() => undefined}
			/>
		));
		const field = reply(screen.container, "maya", "half");
		setClosed(["maya"]);
		flush();
		expect(shown(field)).toBe(true);
		expect(field.value).toBe("half");
		expect(document.activeElement === field).toBe(true);
	});

	test("a send from a closed comment reopens it and focuses Reply", async () => {
		const fake = manual();
		const screen = mount({ onReply: fake.onReply });
		reply(screen.container, "maya");
		fireEvent.click(toggle(screen.container, "maya"));
		fireEvent.click(one(itemOf(screen.container, "maya"), ".comment-thread-send"));
		await drain();
		fake.settle();
		await drain();
		expect(shown(bodyOf(screen.container, "maya"))).toBe(true);
		expect(document.activeElement === one(article(screen.container, "maya"), ".comment-thread-reply")).toBe(true);
	});

	test("a failed send from a closed comment leaves it closed and focuses Retry", async () => {
		const fake = manual();
		const screen = mount({ onReply: fake.onReply });
		reply(screen.container, "maya");
		fireEvent.click(toggle(screen.container, "maya"));
		const send = one(itemOf(screen.container, "maya"), ".comment-thread-send");
		fireEvent.click(send);
		await drain();
		fake.fail();
		await drain();
		expect(shown(bodyOf(screen.container, "maya"))).toBe(false);
		expect(document.activeElement === send).toBe(true);
	});
});

describe('CommentThread: collapse="comment" and sections', () => {
	test("Continue thread works as before and hides with its comment", () => {
		const screen = mount();
		const button = continueOf(screen.container, "ana");
		fireEvent.click(button);
		expect(button.getAttribute("aria-expanded")).toBe("true");
		fireEvent.click(toggle(screen.container, "ana"));
		expect(shown(button)).toBe(false);
		expect(shown(replies(screen.container, "ana"))).toBe(false);
		fireEvent.click(toggle(screen.container, "ana"));
		expect(shown(button)).toBe(true);
		expect(button.getAttribute("aria-expanded")).toBe("true");
	});

	test("continuing into a closed comment reopens it", () => {
		const changes: string[][] = [];
		const screen = mount({ defaultCollapsed: ["tom-2"], onCollapsedChange: (ids) => changes.push(ids) });
		fireEvent.click(continueOf(screen.container, "ana"));
		expect(changes).toEqual([[]]);
		expect(shown(bodyOf(screen.container, "tom-2"))).toBe(true);
		// Going back closes only the section.
		fireEvent.click(continueOf(screen.container, "ana"));
		expect(changes).toHaveLength(1);
	});

	test("in the default mode Continue leaves a closed reply closed", () => {
		const screen = mount({ collapse: undefined, defaultCollapsed: ["tom-2"] });
		fireEvent.click(continueOf(screen.container, "ana"));
		expect(shown(replies(screen.container, "tom-2"))).toBe(false);
	});

	test("narrow and level-9 sections inside a closed comment hide with it and come back as they were", () => {
		const screen = mount({ items: [chain()] });
		const narrow = continueOf(screen.container, "l2");
		const always = continueOf(screen.container, "l8");
		expect(always.classList.contains("comment-thread-continue-always")).toBe(true);
		fireEvent.click(narrow);
		fireEvent.click(always);
		one(bodyOf(screen.container, "l10"), "a").focus();
		fireEvent.click(toggle(screen.container, "l1"));
		expect([narrow, always, bodyOf(screen.container, "l10")].map(shown)).toEqual([false, false, false]);
		expect(document.activeElement === toggle(screen.container, "l1")).toBe(true);
		fireEvent.click(toggle(screen.container, "l1"));
		expect([narrow, always, bodyOf(screen.container, "l10")].map(shown)).toEqual([true, true, true]);
		expect(always.getAttribute("aria-expanded")).toBe("true");
		// A level-9 comment's own section control goes when it closes.
		fireEvent.click(toggle(screen.container, "l8"));
		expect(shown(always)).toBe(false);
	});
});
