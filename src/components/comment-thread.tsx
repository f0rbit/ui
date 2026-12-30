import {
	For,
	Show,
	createEffect,
	createMemo,
	createSignal,
	createUniqueId,
	flush,
	omit,
	onCleanup,
	onFlush,
	onSettled,
	untrack,
} from "solid-js";
import type { JSX } from "@solidjs/web";
import { AlertDialog } from "./alert-dialog";
import { ariaBool } from "./aria";
import { Badge } from "./badge";
import { Button } from "./button";
import { Chevron } from "./chevron";
import {
	buildLayout,
	closeDraft,
	composerGuides,
	countReplies,
	draftFor,
	editDraft,
	guidesFor,
	isBlank,
	markFailed,
	markSending,
	openDraft,
	type CommentAction,
	type CommentDraft,
	type CommentItem,
	type CommentRowLayout,
	type GuideSpan,
	type LiveComment,
} from "./comment-model";
import { Dropdown, DropdownDivider, DropdownItem, DropdownMenu } from "./dropdown";
import { Empty } from "./empty";
import { FormField } from "./form-field";
import { IconMore } from "./icon";
import { Textarea } from "./input";

export { buildComments } from "./comment-model";
export type {
	CommentAction,
	CommentItem,
	CommentRole,
	CommentRow,
	CommentTime,
	DeletedComment,
	LiveComment,
} from "./comment-model";

/** What a toggle closes: the replies, or everything below a comment's byline. */
export type CommentCollapse = "replies" | "comment";

export type CommentThreadText = {
	reply: string;
	replyTo: (author: string) => string;
	moreFor: (author: string) => string;
	replyingTo: (author: string) => string;
	replyingToDeleted: string;
	articleTop: (author: string) => string;
	articleReply: (author: string, parent: string) => string;
	articleReplyDeleted: (author: string) => string;
	showReplies: (count: number) => string;
	hideReplies: string;
	continueThread: (count: number) => string;
	/** Screen-reader ending of the replies toggles: "Hide replies" + "to Maya Chen". */
	repliesTo: (author: string) => string;
	/** `collapse="comment"`: the byline toggle's visible words. */
	replyCount: (count: number) => string;
	/** Screen-reader ending of that toggle under a deleted comment. */
	repliesToDeleted: string;
	/** Name of that toggle on a comment without replies. */
	toggleComment: (author: string) => string;
	/** Name of the `time.href` link; keep `time` in it, as it is the visible text. */
	permalink: (author: string, time: string) => string;
	backToThread: string;
	addComment: string;
	newComment: string;
	postComment: string;
	sendReply: string;
	cancel: string;
	retry: string;
	sending: string;
	notSent: string;
	replySent: string;
	commentPosted: string;
	commentDeleted: string;
	deleteItem: string;
	deleteTitle: string;
	deleteConfirm: string;
	repliesStay: string;
	emptyTitle: string;
	/** No default: render nothing when absent. */
	emptyDescription?: string;
};

const replies = (count: number) => `${String(count)} ${count === 1 ? "reply" : "replies"}`;

const DEFAULT_TEXT: CommentThreadText = {
	reply: "Reply",
	replyTo: (author) => `Reply to ${author}`,
	moreFor: (author) => `More actions for ${author}`,
	replyingTo: (author) => `Replying to ${author}`,
	replyingToDeleted: "Replying to a deleted comment",
	articleTop: (author) => `Comment by ${author}`,
	articleReply: (author, parent) => `Reply by ${author} to ${parent}`,
	articleReplyDeleted: (author) => `Reply by ${author} to a deleted comment`,
	showReplies: (count) => `Show ${replies(count)}`,
	hideReplies: "Hide replies",
	continueThread: (count) => `Continue thread · ${replies(count)}`,
	repliesTo: (author) => `to ${author}`,
	replyCount: replies,
	repliesToDeleted: "to a deleted comment",
	toggleComment: (author) => `Comment by ${author}`,
	permalink: (author, time) => `${time}, comment by ${author}`,
	backToThread: "Back to thread",
	addComment: "Add comment",
	newComment: "New comment",
	postComment: "Post comment",
	sendReply: "Send reply",
	cancel: "Cancel",
	retry: "Retry",
	sending: "Sending…",
	notSent: "Not sent. Your draft is still here.",
	replySent: "Reply sent.",
	commentPosted: "Comment posted.",
	commentDeleted: "Comment deleted",
	deleteItem: "Delete comment…",
	deleteTitle: "Delete comment?",
	deleteConfirm: "Delete",
	repliesStay: "Replies stay in place.",
	emptyTitle: "No comments yet",
};

export type CommentThreadProps<T> = {
	/** Accessible name of the region. */
	label: string;
	items: readonly CommentItem<T>[];
	renderBody: (body: T, id: string) => JSX.Element;
	/** Omitting a handler removes its control; no handlers give a read-only thread. */
	onComment?: (text: string) => void | Promise<void>;
	onReply?: (parent: LiveComment<T>, text: string) => void | Promise<void>;
	onDelete?: (comment: LiveComment<T>) => void | Promise<void>;
	/** The More menu lists these, a divider, then "Delete comment…" when the comment allows it. */
	actions?: (comment: LiveComment<T>) => readonly CommentAction[];
	/** `"comment"` moves the toggle into the byline and closes the body too. Default `"replies"`. */
	collapse?: CommentCollapse;
	/** Controlled closed-branch ids; the list holds closed ids, so new replies appear open. */
	collapsed?: readonly string[];
	defaultCollapsed?: readonly string[];
	onCollapsedChange?: (ids: string[]) => void;
	/** Failed sends only; the default is the `notSent` string. */
	errorMessage?: (error: unknown) => string;
	text?: Partial<CommentThreadText>;
} & Omit<JSX.HTMLAttributes<HTMLElement>, "children">;

/** null = the new top-level comment box. */
type Target = string | null;
type Opener = "reply" | "more";

/** What the rows and reply boxes share with the thread that owns the state. */
type Thread<T> = {
	props: CommentThreadProps<T>;
	text: () => CommentThreadText;
	domId: (kind: string, target: Target) => string;
	layout: () => Map<string, CommentRowLayout>;
	collapsed: () => readonly string[];
	continued: () => readonly string[];
	drafts: () => readonly CommentDraft[];
	rows: Map<string, HTMLElement>;
	boxes: Map<Target, HTMLElement>;
	toggle: { branch: (id: string) => void; section: (id: string) => void };
	box: {
		open: (target: Target, opener: Opener, quoted?: string) => void;
		focus: (target: Target) => void;
		edit: (target: Target, value: string) => void;
		cancel: (target: Target) => void;
		send: (target: Target) => void;
	};
	askDelete: (comment: LiveComment<T>) => void;
};

function Guides(props: { spans: readonly GuideSpan[] }) {
	return (
		<div class="tree-guides" aria-hidden="true">
			<For each={props.spans}>
				{(span) => <span class={[`tree-guide-${span.kind}`, span.wideOnly && "comment-thread-guide-wide"]} />}
			</For>
		</div>
	);
}

/** The reply box, and the new-comment box when `target` is null. */
function Composer<T>(props: { thread: Thread<T>; target: Target; draft: CommentDraft; caption: string }) {
	const target = untrack(() => props.target);
	const text = () => props.thread.text();
	const sending = () => props.draft.status === "sending";
	const failed = () => props.draft.status === "failed";
	const sendLabel = () => (target === null ? text().postComment : text().sendReply);
	const alertId = () => props.thread.domId("alert", target);
	const fieldId = () => props.thread.domId("field", target);
	let box_ref: HTMLElement | undefined;

	// A comment removed while someone types moves its box to the thread's end: focus goes with it.
	onCleanup(() => {
		if (box_ref?.contains(document.activeElement)) {
			onSettled(() => {
				props.thread.box.focus(target);
			});
		}
	});

	return (
		<div
			class="comment-thread-editor"
			ref={(el) => {
				box_ref = el;
				props.thread.boxes.set(target, el);
			}}
		>
			<FormField label={props.caption} id={fieldId()}>
				<Textarea
					id={fieldId()}
					rows={3}
					value={props.draft.text}
					readonly={sending()}
					aria-describedby={failed() ? alertId() : undefined}
					onInput={(event) => {
						props.thread.box.edit(target, event.currentTarget.value);
					}}
				/>
			</FormField>
			<div class="comment-thread-editor-actions">
				<Show when={sending()}>
					<span class="comment-thread-sending">{text().sending}</span>
				</Show>
				<Show when={failed()}>
					<span class="comment-thread-alert" role="alert" id={alertId()}>
						{props.draft.status === "failed" ? props.draft.message : ""}
					</span>
				</Show>
				{/* One group, so a long message wraps above both buttons rather than between them. */}
				<div class="comment-thread-editor-buttons">
					<Show when={!sending()}>
						<Button
							variant="ghost"
							size="sm"
							class="comment-thread-cancel"
							onClick={() => {
								props.thread.box.cancel(target);
							}}
						>
							{text().cancel}
						</Button>
					</Show>
					<Button
						variant="primary"
						size="sm"
						class="comment-thread-send"
						disabled={isBlank(props.draft.text)}
						loading={sending()}
						aria-label={sending() ? sendLabel() : undefined}
						onClick={() => {
							props.thread.box.send(target);
						}}
					>
						{failed() ? text().retry : sendLabel()}
					</Button>
				</div>
			</div>
		</div>
	);
}

/** One comment: its guides and article, its reply box, then its replies. */
function Entry<T>(props: {
	thread: Thread<T>;
	comment: CommentItem<T>;
	level: number;
	/** The parent's guide rails: one is-last flag per level from 1 down to the parent. */
	ancestors: readonly boolean[];
	last: boolean;
}) {
	const thread = untrack(() => props.thread);
	const level = untrack(() => props.level);
	const text = () => thread.text();
	const id = createMemo(() => props.comment.id);
	const layout = createMemo(() => thread.layout().get(id()));
	const draft = createMemo(() => draftFor(thread.drafts(), id()));
	const live = createMemo((): LiveComment<T> | undefined =>
		props.comment.deleted === true ? undefined : props.comment,
	);
	const author = createMemo(() => live()?.author);
	const rails = createMemo((): readonly boolean[] => (level === 0 ? [] : [...props.ancestors, props.last]));
	const replyCount = createMemo(() => countReplies(props.comment));
	const menuActions = createMemo((): readonly CommentAction[] => {
		const item = live();
		return item === undefined ? [] : (thread.props.actions?.(item) ?? []);
	});
	const canDelete = () => thread.props.onDelete !== undefined && live()?.canDelete === true;
	const canReply = () => thread.props.onReply !== undefined && live() !== undefined && live()?.canReply !== false;
	const isOpen = () => !thread.collapsed().includes(id());
	const collapsible = () => thread.props.collapse === "comment";
	// A deleted comment without replies has nothing to close, and no toggle to reopen it.
	const folded = () => collapsible() && !isOpen() && (live() !== undefined || replyCount() > 0);
	const section = createMemo(() => layout()?.section ?? null);
	const continued = () => thread.continued().includes(id());
	const sectionShown = () => section() !== null && isOpen() && continued();

	const caption = () => {
		const name = author();
		return name === undefined ? text().replyingToDeleted : text().replyingTo(name);
	};
	const targetText = () => {
		const name = layout()?.parentName;
		return name === undefined ? text().replyingToDeleted : text().replyingTo(name);
	};
	const articleLabel = () => {
		const name = author();
		if (name === undefined) return text().commentDeleted;
		if (level === 0) return text().articleTop(name);
		const parent = layout()?.parentName;
		return parent === undefined ? text().articleReplyDeleted(name) : text().articleReply(name, parent);
	};
	const suffix = () => {
		const name = author();
		return name === undefined ? "" : ` ${text().repliesTo(name)}`;
	};

	const toggleSuffix = () => {
		const name = author();
		if (replyCount() === 0) return name === undefined ? "" : text().toggleComment(name);
		return ` ${name === undefined ? text().repliesToDeleted : text().repliesTo(name)}`;
	};
	/** Only ids that exist: a deleted comment has no body, a leaf no replies list. */
	const controlled = () =>
		[live() && thread.domId("body", id()), replyCount() > 0 && thread.domId("replies", id())].filter(Boolean).join(" ");

	// The menu restores focus to More as it closes, so the field is focused again after that flush.
	const replyFromMenu = (quoted?: string) => {
		if (!canReply()) return;
		thread.box.open(id(), "more", quoted);
		onFlush(() => {
			thread.box.focus(id());
		});
	};

	const backToThread = () => {
		thread.toggle.section(id());
		flush();
		const opener = thread.rows.get(id())?.querySelector<HTMLButtonElement>(".comment-thread-continue");
		if (typeof opener?.scrollIntoView === "function") opener.scrollIntoView({ block: "nearest" });
		opener?.focus();
	};

	const TargetLine = () => (
		<Show when={layout()?.target}>
			{(width) => (
				<span
					class={["comment-thread-target", width() === "narrow" && "comment-thread-target-narrow"]}
					hidden={folded() ? true : undefined}
				>
					{targetText()}
				</span>
			)}
		</Show>
	);

	const CollapseToggle = () => (
		<Button
			variant="ghost"
			size="sm"
			class="comment-thread-toggle"
			aria-expanded={ariaBool(isOpen())}
			aria-controls={controlled()}
			onClick={() => {
				thread.toggle.branch(id());
			}}
		>
			<Chevron expanded={isOpen()} size="0.75em" />
			<Show when={replyCount() > 0}>
				<span>{text().replyCount(replyCount())}</span>
			</Show>
			<span class="sr-only">{toggleSuffix()}</span>
		</Button>
	);

	const Tombstone = () => <p class="comment-thread-deleted">{text().commentDeleted}</p>;

	return (
		<li class="comment-thread-item">
			<div class="comment-thread-row">
				<Show when={level > 0}>
					<Guides spans={guidesFor(level, rails())} />
				</Show>
				<article
					class="comment-thread-entry"
					aria-label={articleLabel()}
					tabindex={-1}
					data-comment-id={id()}
					ref={(el) => {
						thread.rows.set(id(), el);
					}}
				>
					<Show
						when={live()}
						fallback={
							<>
								<TargetLine />
								<Show when={collapsible() && replyCount() > 0} fallback={<Tombstone />}>
									<div class="comment-thread-deleted-row">
										<Tombstone />
										<CollapseToggle />
									</div>
								</Show>
							</>
						}
					>
						{(item) => {
							// Memoised so a refresh with the same body never rebuilds it under a text selection.
							const body = createMemo(() => item().body);
							const Stamp = () => (
								<time class="comment-thread-time" datetime={item().time.iso} title={item().time.title}>
									{item().time.text}
								</time>
							);
							return (
								<>
									<header class="comment-thread-meta">
										<div class={["comment-thread-byline", collapsible() && "comment-thread-byline-toggles"]}>
											<span class="comment-thread-author">{item().author}</span>
											<Show when={item().role}>
												{(role) => (
													<Badge size="sm" variant={role().variant}>
														{role().label}
													</Badge>
												)}
											</Show>
											<Show when={item().time.href} fallback={<Stamp />}>
												{(href) => (
													<a
														class="comment-thread-permalink"
														href={href()}
														aria-label={text().permalink(item().author, item().time.text)}
													>
														<Stamp />
													</a>
												)}
											</Show>
											<Show when={collapsible()}>
												<CollapseToggle />
											</Show>
										</div>
										<div class="comment-thread-controls">
											<Show when={canReply()}>
												<Button
													variant="ghost"
													size="sm"
													class="comment-thread-reply"
													aria-label={text().replyTo(item().author)}
													onClick={() => {
														thread.box.open(id(), "reply");
													}}
												>
													{text().reply}
												</Button>
											</Show>
											<Show when={menuActions().length > 0 || canDelete()}>
												<Dropdown
													trigger={(trigger_props) => (
														<Button
															variant="ghost"
															icon
															size="sm"
															label={text().moreFor(item().author)}
															class="comment-thread-more"
															{...trigger_props}
														>
															<IconMore />
														</Button>
													)}
												>
													<DropdownMenu>
														{/* Keyed by label: `actions` returns fresh objects, and a focused item must survive. */}
														<For keyed={(action) => action.label} each={menuActions()}>
															{(action) => (
																<DropdownItem
																	disabled={action().disabled}
																	onClick={() => {
																		action().onSelect(replyFromMenu);
																	}}
																>
																	{action().label}
																</DropdownItem>
															)}
														</For>
														<Show when={menuActions().length > 0 && canDelete()}>
															<DropdownDivider />
														</Show>
														<Show when={canDelete()}>
															<DropdownItem
																data-tone="error"
																onClick={() => {
																	thread.askDelete(item());
																}}
															>
																{text().deleteItem}
															</DropdownItem>
														</Show>
													</DropdownMenu>
												</Dropdown>
											</Show>
										</div>
									</header>
									<TargetLine />
									<div
										class={["comment-thread-body", "prose"]}
										id={collapsible() ? thread.domId("body", id()) : undefined}
										hidden={folded() ? true : undefined}
									>
										{thread.props.renderBody(body(), id())}
									</div>
								</>
							);
						}}
					</Show>
					<Show when={replyCount() > 0}>
						<Show when={section() !== "always" && !collapsible()}>
							<Button
								variant="ghost"
								size="sm"
								class={["comment-thread-foot", section() === "narrow" && "comment-thread-foot-replaced"]}
								aria-expanded={ariaBool(isOpen())}
								aria-controls={thread.domId("replies", id())}
								onClick={() => {
									thread.toggle.branch(id());
								}}
							>
								<Chevron expanded={isOpen()} size="0.75em" />
								<span>{isOpen() ? text().hideReplies : text().showReplies(replyCount())}</span>
								<span class="sr-only">{suffix()}</span>
							</Button>
						</Show>
						<Show when={section() !== null}>
							<Button
								variant="ghost"
								size="sm"
								class={["comment-thread-continue", section() === "always" && "comment-thread-continue-always"]}
								aria-expanded={ariaBool(sectionShown())}
								aria-controls={thread.domId("replies", id())}
								hidden={folded() ? true : undefined}
								onClick={() => {
									thread.toggle.section(id());
								}}
							>
								<Chevron expanded={sectionShown()} size="0.75em" />
								<span>{sectionShown() ? text().backToThread : text().continueThread(replyCount())}</span>
								<span class="sr-only">{sectionShown() ? "" : suffix()}</span>
							</Button>
						</Show>
					</Show>
				</article>
			</div>
			<Show when={draft()}>
				{(open_draft) => (
					<div class="comment-thread-row">
						<Show when={level > 0}>
							<Guides spans={composerGuides(guidesFor(level, rails()))} />
						</Show>
						<Composer thread={thread} target={id()} draft={open_draft()} caption={caption()} />
					</div>
				)}
			</Show>
			<Show when={replyCount() > 0}>
				<ol
					role="list"
					id={thread.domId("replies", id())}
					class={[
						"comment-thread-replies",
						section() !== null && "comment-thread-section",
						section() === "narrow" && "comment-thread-section-narrow",
						section() === "always" && "comment-thread-section-always",
						sectionShown() && "comment-thread-section-open",
						section() !== null && !continued() && "comment-thread-section-unopened",
					]}
					hidden={isOpen() ? undefined : true}
				>
					<For keyed={(child) => child.id} each={props.comment.replies ?? []}>
						{(child, index) => (
							<Entry
								thread={thread}
								comment={child()}
								level={level + 1}
								ancestors={rails()}
								last={index() === (props.comment.replies?.length ?? 0) - 1}
							/>
						)}
					</For>
					<Show when={section() !== null}>
						<li class="comment-thread-back-item">
							<Button variant="ghost" size="sm" class="comment-thread-back" onClick={backToThread}>
								{text().backToThread}
							</Button>
						</li>
					</Show>
				</ol>
			</Show>
		</li>
	);
}

const indexById = <T,>(
	items: readonly CommentItem<T>[],
	index = new Map<string, CommentItem<T>>(),
): Map<string, CommentItem<T>> => {
	for (const item of items) {
		index.set(item.id, item);
		indexById(item.replies ?? [], index);
	}
	return index;
};

/** The parts a closed comment hides with `collapse="comment"`. */
const FOLDABLE = [".comment-thread-body", ".comment-thread-replies", ".comment-thread-continue"]
	.map((part) => `${part}[hidden]`)
	.join(", ");

/** The outermost closed part between `el` and `root`: its comment's toggle is still on screen. */
const foldedAround = (el: Element | null, root: Element): Element | undefined => {
	if (el === null || el === root) return undefined;
	return foldedAround(el.parentElement, root) ?? (el.matches(FOLDABLE) ? el : undefined);
};

/** Focus left in a part that just closed goes to that comment's toggle, not to <body>. */
const rescueFocus = (held: Element, root: Element) => {
	if (document.activeElement !== held && document.activeElement !== document.body) return;
	// The comment's own toggle comes before its replies' in document order.
	foldedAround(held, root)
		?.closest(".comment-thread-item")
		?.querySelector<HTMLElement>(".comment-thread-toggle")
		?.focus();
};

const unsendable = () => Promise.reject(new Error("there is nothing to send this to"));

/** Focus may move after a send only if it never left the box, or fell to the page. */
const mayMoveFocus = (box: HTMLElement | undefined) => {
	const active = document.activeElement;
	return active === null || active === document.body || (box?.contains(active) ?? false);
};

/**
 * A nested comment thread: Tree's guide lines, a compact byline, the reply box under the comment
 * being answered, failed sends that keep the draft, deleted parents whose replies stay reachable
 * and a phone depth limit rendered as full server markup behind a container query.
 */
export function CommentThread<T>(props: CommentThreadProps<T>) {
	const rest = omit(
		props,
		"label",
		"items",
		"renderBody",
		"onComment",
		"onReply",
		"onDelete",
		"actions",
		"collapse",
		"collapsed",
		"defaultCollapsed",
		"onCollapsedChange",
		"errorMessage",
		"text",
		"class",
		"ref",
	);
	const text = createMemo((): CommentThreadText => ({ ...DEFAULT_TEXT, ...props.text }));
	const uid = createUniqueId();

	const [internalCollapsed, setInternalCollapsed] = createSignal<readonly string[]>(
		untrack(() => [...(props.defaultCollapsed ?? [])]),
	);
	const collapsed = () => props.collapsed ?? internalCollapsed();
	// Open "Continue thread" sections are internal: they only matter in some layouts.
	const [continued, setContinued] = createSignal<readonly string[]>([]);
	const [drafts, setDrafts] = createSignal<readonly CommentDraft[]>([]);
	const [statusText, setStatusText] = createSignal("");
	const [deleteTarget, setDeleteTarget] = createSignal<{ item: LiveComment<T>; parent_id: string | null }>();

	const layout = createMemo(() => buildLayout(props.items, collapsed(), continued()));
	const itemsById = createMemo(() => indexById(props.items));
	const orphans = createMemo(() => drafts().filter((draft) => draft.target !== null && !itemsById().has(draft.target)));

	const rows = new Map<string, HTMLElement>();
	const boxes = new Map<Target, HTMLElement>();
	const openers = new Map<Target, Opener>();
	// The comment as it was when its box opened, so a removed parent can still be answered
	// (the server decides whether to refuse).
	const snapshots = new Map<string, { item: LiveComment<T>; path: readonly string[] }>();
	// Signal reads lag writes, so two clicks could both pass a status check.
	const inFlight = new Set<Target>();
	let root_ref: HTMLElement | undefined;

	/** The comment's id and every ancestor's. */
	const pathOf = (id: string): string[] => {
		const entry = layout().get(id);
		if (entry === undefined) return [];
		return [id, ...(entry.parentId === null ? [] : pathOf(entry.parentId))];
	};

	// Reordering moves row nodes, and the browser blurs whatever a moved node holds. The compute
	// runs before the rows move and the apply after, so focus can be handed back.
	createEffect(
		() => {
			layout();
			// Also runs during SSR, where neither `document` nor `HTMLElement` exists.
			const active = typeof document === "object" ? document.activeElement : null;
			return { held: active !== null && root_ref?.contains(active) ? (active as HTMLElement) : undefined };
		},
		({ held }) => {
			if (held?.isConnected && document.activeElement === document.body) held.focus({ preventScroll: true });
		},
	);

	// The compute reads focus before the parts hide, however the list changed: a toggle or the app.
	createEffect(
		() => {
			collapsed();
			const active = typeof document === "object" ? document.activeElement : null;
			return { held: active !== null && root_ref?.contains(active) ? active : undefined };
		},
		({ held }) => {
			if (held !== undefined && root_ref !== undefined) rescueFocus(held, root_ref);
		},
	);

	const setCollapsed = (ids: string[]) => {
		if (props.collapsed === undefined) setInternalCollapsed(ids);
		props.onCollapsedChange?.(ids);
	};

	const toggleBranch = (id: string) => {
		const ids = collapsed();
		setCollapsed(ids.includes(id) ? ids.filter((entry) => entry !== id) : [...ids, id]);
	};

	const toggleSection = (id: string) => {
		// On a phone Continue is the only toggle, so it must also reopen a collapsed branch.
		if (collapsed().includes(id)) {
			toggleBranch(id);
			setContinued((ids) => [...new Set([...ids, id])]);
			return;
		}
		const opening = !continued().includes(id);
		setContinued((ids) => (ids.includes(id) ? ids.filter((entry) => entry !== id) : [...ids, id]));
		// Continuing into a closed comment would land on a lone byline, so it reopens.
		const first = itemsById().get(id)?.replies?.at(0)?.id;
		if (opening && props.collapse === "comment" && first !== undefined && collapsed().includes(first)) {
			toggleBranch(first);
		}
	};

	/** Opens every branch and section on the way to a new reply. */
	const reveal = (target: string) => {
		const path = layout().has(target) ? pathOf(target) : (snapshots.get(target)?.path ?? []);
		const closed = collapsed();
		const remaining = closed.filter((id) => !path.includes(id));
		if (remaining.length !== closed.length) setCollapsed(remaining);
		// Marked even where no section exists yet: the new reply may be what creates it.
		setContinued((ids) => [...new Set([...ids, ...path])]);
	};

	const focusField = (target: Target) => {
		const field = boxes.get(target)?.querySelector("textarea");
		if (!field?.isConnected) return;
		field.focus();
		field.setSelectionRange(field.value.length, field.value.length);
	};

	const openerOf = (target: Target): HTMLElement | undefined => {
		if (target === null) return root_ref?.querySelector<HTMLElement>(".comment-thread-add") ?? root_ref;
		const article = rows.get(target);
		if (!article?.isConnected) return root_ref;
		return article.querySelector<HTMLElement>(`.comment-thread-${openers.get(target) ?? "reply"}`) ?? article;
	};

	const open = (target: Target, opener: Opener, quoted?: string) => {
		const item = target === null ? undefined : itemsById().get(target);
		if (target !== null && item !== undefined && item.deleted !== true) {
			snapshots.set(target, { item, path: pathOf(target) });
		}
		openers.set(target, opener);
		// The sections around the box count as opened, so narrowing the screen doesn't hide it.
		if (target !== null) setContinued((ids) => [...new Set([...ids, ...pathOf(target).slice(1)])]);
		setDrafts((current) => openDraft(current, target, quoted));
		flush();
		focusField(target);
	};

	const cancel = (target: Target) => {
		setDrafts((current) => closeDraft(current, target));
		flush();
		openerOf(target)?.focus();
	};

	const onSent = (target: Target) => {
		inFlight.delete(target);
		const box = boxes.get(target);
		setDrafts((current) => closeDraft(current, target));
		if (target !== null) reveal(target);
		setStatusText(target === null ? text().commentPosted : text().replySent);
		flush();
		if (mayMoveFocus(box)) openerOf(target)?.focus();
	};

	const onFailed = (target: Target, reason: unknown) => {
		inFlight.delete(target);
		const message = props.errorMessage?.(reason) ?? text().notSent;
		setDrafts((current) => markFailed(current, target, message));
		flush();
		const box = boxes.get(target);
		if (mayMoveFocus(box)) box?.querySelector<HTMLElement>(".comment-thread-send")?.focus();
	};

	const dispatch = (target: Target, body: string): void | Promise<void> => {
		if (target === null) return props.onComment === undefined ? unsendable() : props.onComment(body);
		const current = itemsById().get(target);
		const parent = current !== undefined && current.deleted !== true ? current : snapshots.get(target)?.item;
		return props.onReply === undefined || parent === undefined ? unsendable() : props.onReply(parent, body);
	};

	const send = (target: Target) => {
		const draft = draftFor(drafts(), target);
		if (draft === undefined || inFlight.has(target) || isBlank(draft.text)) return;
		inFlight.add(target);
		// Before the loading button disables itself, so focus never drops to <body>.
		boxes.get(target)?.querySelector("textarea")?.focus();
		setStatusText("");
		setDrafts((current) => markSending(current, target));
		// Chained so that a handler that throws synchronously is a failed send too.
		Promise.resolve()
			.then(() => dispatch(target, draft.text))
			.then(
				() => {
					onSent(target);
				},
				(reason: unknown) => {
					onFailed(target, reason);
				},
			);
	};

	const askDelete = (item: LiveComment<T>) => {
		setDeleteTarget({ item, parent_id: layout().get(item.id)?.parentId ?? null });
	};

	const finishDelete = async (): Promise<void> => {
		const target = deleteTarget();
		if (target === undefined) return;
		await props.onDelete?.(target.item);
		setDeleteTarget(undefined);
		// onFlush runs after Modal has restored its own focus.
		onFlush(() => {
			const parent = target.parent_id === null ? undefined : rows.get(target.parent_id);
			const next = [rows.get(target.item.id), parent, root_ref].find((el) => el?.isConnected);
			next?.focus();
		});
	};

	const thread: Thread<T> = {
		props,
		text,
		domId: (kind, target) => `${uid}-${kind}-${target === null ? "new" : `c-${encodeURIComponent(target)}`}`,
		layout,
		collapsed,
		continued,
		drafts,
		rows,
		boxes,
		toggle: { branch: toggleBranch, section: toggleSection },
		box: {
			open,
			focus: focusField,
			edit: (target, value) => {
				setDrafts((current) => editDraft(current, target, value));
			},
			cancel,
			send,
		},
		askDelete,
	};

	const AddButton = () => (
		<Button
			variant="secondary"
			size="sm"
			class="comment-thread-add"
			onClick={() => {
				open(null, "reply");
			}}
		>
			{text().addComment}
		</Button>
	);

	return (
		<section
			class={["comment-thread", props.class]}
			aria-label={props.label}
			tabindex={-1}
			ref={[
				(el: HTMLElement) => {
					root_ref = el;
				},
				props.ref,
			]}
			{...rest}
		>
			<Show
				when={props.items.length > 0 || orphans().length > 0 || draftFor(drafts(), null) !== undefined}
				fallback={
					<Show when={props.onComment !== undefined}>
						<Empty size="sm" title={text().emptyTitle} description={text().emptyDescription}>
							<AddButton />
						</Empty>
					</Show>
				}
			>
				<Show when={props.items.length > 0}>
					<ol role="list" class="comment-thread-list">
						<For keyed={(item) => item.id} each={props.items}>
							{(item, index) => (
								<Entry
									thread={thread}
									comment={item()}
									level={0}
									ancestors={[]}
									last={index() === props.items.length - 1}
								/>
							)}
						</For>
					</ol>
				</Show>
				<For keyed={(draft) => draft.target ?? ""} each={orphans()}>
					{(draft) => (
						<div class="comment-thread-orphan">
							<Composer thread={thread} target={draft().target} draft={draft()} caption={text().replyingToDeleted} />
						</div>
					)}
				</For>
				<Show when={props.onComment !== undefined}>
					<Show when={draftFor(drafts(), null)} fallback={<AddButton />}>
						{(draft) => <Composer thread={thread} target={null} draft={draft()} caption={text().newComment} />}
					</Show>
				</Show>
			</Show>
			<span class="sr-only" role="status">
				{statusText()}
			</span>
			<Show when={deleteTarget()}>
				{(target) => (
					<AlertDialog
						open
						title={text().deleteTitle}
						description={countReplies(target().item) > 0 ? text().repliesStay : undefined}
						tone="destructive"
						confirmLabel={text().deleteConfirm}
						onConfirm={finishDelete}
						onCancel={() => {
							setDeleteTarget(undefined);
						}}
					/>
				)}
			</Show>
		</section>
	);
}
