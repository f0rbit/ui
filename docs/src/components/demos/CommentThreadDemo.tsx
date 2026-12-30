import { For, createMemo, createSignal } from "solid-js";
import {
	Button,
	CommentThread,
	Modal,
	ModalBody,
	ModalHeader,
	ModalTitle,
	type CommentAction,
	type CommentItem,
	type LiveComment,
} from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";
import {
	addReply,
	blogItems,
	bookingItems,
	createFakeSender,
	failingItems,
	markDeleted,
	posted,
	readOnlyItems,
	readingItems,
	removedItems,
	type Body,
} from "./comment-thread-fixture";

const inset = { "padding-inline": "var(--space-ms)" };

const renderBody = (body: Body) => (
	<p>
		{body.text}
		{body.link === undefined ? undefined : <a href={body.link.href}>{body.link.label}</a>}
		{body.after}
	</p>
);

/** Paragraphs, under the id each permalink points at. */
const renderPost = (body: Body, id: string) => (
	<div id={`reading-${id}`} class="stack stack-sm">
		<For each={body.text.split("\n\n")}>{(paragraph) => <p>{paragraph}</p>}</For>
	</div>
);

/** One thread's app-side state: comments in a signal, and handlers that really change them. */
const createThread = (initial: () => readonly CommentItem<Body>[], prefix: string) => {
	const [items, setItems] = createSignal<readonly CommentItem<Body>[]>(initial());
	const server = createFakeSender();
	let count = 0;
	const next = (text: string) => {
		count += 1;
		return posted(`${prefix}-${String(count)}`, text);
	};
	return {
		items,
		server,
		onReply: (parent: LiveComment<Body>, text: string) =>
			server.send(() => setItems((list) => addReply(list, parent.id, next(text)))),
		onComment: (text: string) => server.send(() => setItems((list) => [...list, next(text)])),
		onDelete: (target: LiveComment<Body>) => server.send(() => setItems((list) => markDeleted(list, target.id))),
	};
};

const quote = (comment: LiveComment<Body>): readonly CommentAction[] => [
	{
		label: "Quote in reply",
		onSelect: (reply) => {
			reply(`> ${comment.body.text}\n\n`);
		},
	},
];

export function CommentThreadDemo() {
	const blog = createThread(blogItems, "blog");
	const booking = createThread(bookingItems, "booking");
	const failing = createThread(failingItems, "failing");
	const empty = createThread(() => [], "empty");
	const dialogThread = createThread(bookingItems, "modal");
	const [modalOpen, setModalOpen] = createSignal(false);
	const [newest, setNewest] = createSignal(false);
	const [failNext, setFailNext] = createSignal(false);
	const blogView = createMemo(() => (newest() ? blog.items().toReversed() : blog.items()));
	const removed = removedItems();
	const archived = readOnlyItems();
	const discussion = readingItems();

	const toggleFail = () => {
		const value = !failNext();
		setFailNext(value);
		failing.server.failNext(value);
	};
	// The fake server consumes the failure as it takes the request; the button follows.
	const afterSend = (request: Promise<void>) => {
		setFailNext(false);
		return request;
	};

	return (
		<DemoContainer title="CommentThread">
			<div class="demo-section" id="comment-thread-blog">
				<h4 style={inset}>blog comments</h4>
				<div class="row row-end">
					<Button variant="ghost" size="sm" pressed={newest()} onClick={() => setNewest(!newest())}>
						newest first
					</Button>
				</div>
				<CommentThread
					label="Comments on seat bookings"
					items={blogView()}
					renderBody={renderBody}
					onReply={blog.onReply}
					onComment={blog.onComment}
					actions={quote}
				/>
			</div>

			<div class="demo-section" id="comment-thread-booking">
				<h4 style={inset}>booking conversation</h4>
				<CommentThread
					label="Booking conversation"
					items={booking.items()}
					renderBody={renderBody}
					onReply={booking.onReply}
					onComment={booking.onComment}
					onDelete={booking.onDelete}
				/>
			</div>

			<div class="demo-section" id="comment-thread-states">
				<div class="stack" id="comment-thread-failing">
					<h4 style={inset}>a send that fails</h4>
					<div class="row row-end">
						<Button variant="ghost" size="sm" pressed={failNext()} onClick={toggleFail}>
							fail next send
						</Button>
					</div>
					<CommentThread
						label="Failing send"
						items={failing.items()}
						renderBody={renderBody}
						onReply={(parent, text) => afterSend(failing.onReply(parent, text))}
						onComment={(text) => afterSend(failing.onComment(text))}
					/>
				</div>
				<div class="stack" id="comment-thread-removed">
					<h4 style={inset}>deleted parent, starting closed</h4>
					<CommentThread
						label="Deleted parent"
						items={removed}
						renderBody={renderBody}
						defaultCollapsed={["removed"]}
					/>
				</div>
				<div class="stack" id="comment-thread-empty">
					<h4 style={inset}>no comments yet</h4>
					<CommentThread
						label="Empty thread"
						items={empty.items()}
						renderBody={renderBody}
						onReply={empty.onReply}
						onComment={empty.onComment}
						text={{ emptyDescription: "Ask about the room or your booking." }}
					/>
				</div>
				<div class="stack" id="comment-thread-readonly">
					<h4 style={inset}>read only</h4>
					<CommentThread label="Archived thread" items={archived} renderBody={renderBody} />
				</div>
				<div class="stack" id="comment-thread-in-modal">
					<h4 style={inset}>inside a modal</h4>
					<div class="row" style={inset}>
						<Button variant="secondary" size="sm" onClick={() => setModalOpen(true)}>
							open the conversation
						</Button>
					</div>
					<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
						<ModalHeader>
							<ModalTitle>Booking conversation</ModalTitle>
						</ModalHeader>
						<ModalBody>
							<CommentThread
								label="Booking conversation in a modal"
								items={dialogThread.items()}
								renderBody={renderBody}
								onReply={dialogThread.onReply}
								onDelete={dialogThread.onDelete}
							/>
						</ModalBody>
					</Modal>
				</div>
			</div>

			<div class="demo-section" id="comment-thread-reading">
				<h4 style={inset}>how do you know your backups work?</h4>
				<CommentThread
					label="Discussion about backups"
					items={discussion}
					renderBody={renderPost}
					collapse="comment"
					defaultCollapsed={["lock"]}
				/>
			</div>
		</DemoContainer>
	);
}

export default CommentThreadDemo;
