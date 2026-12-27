import { createSignal } from "solid-js";
import { Button, CommentThread, type CommentItem, type LiveComment } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const at = { text: "2h ago", iso: "2026-12-26T10:00:00Z" };

const comment = (id: string, author: string, body: string, replies?: CommentItem<string>[]): LiveComment<string> => ({
	id,
	author,
	time: at,
	body,
	canDelete: true,
	replies,
});

const initial: CommentItem<string>[] = [
	comment("maya", "Maya Chen", "Can the same person hold two seats?", [
		comment("tom", "Tom Ellis", "Yes, on a single booking.", [
			comment("ana", "Ana Díaz", "What if only one seat is paid for?", [
				comment("tom-2", "Tom Ellis", "The unpaid seat goes back on sale.", [
					{
						...comment("alexandra", "Alexandra van den Berg-Montgomery", "I found booking.seat.released_after_payment_timeout in the log."),
						role: { label: "Author", variant: "info" },
					},
				]),
			]),
		]),
		comment("sam", "Sam Patel", "We hit this on mobile too."),
	]),
	{ id: "gone", deleted: true, replies: [comment("lena", "Lena Park", "Both replies are still here.")] },
];

const addReply = (items: readonly CommentItem<string>[], parent: string, reply: CommentItem<string>): CommentItem<string>[] =>
	items.map((item) => ({
		...item,
		replies: item.id === parent ? [...(item.replies ?? []), reply] : addReply(item.replies ?? [], parent, reply),
	}));

const markDeleted = (items: readonly CommentItem<string>[], id: string): CommentItem<string>[] =>
	items.map((item) =>
		item.id === id
			? { id, deleted: true, replies: item.replies }
			: { ...item, replies: markDeleted(item.replies ?? [], id) },
	);

export function CommentThreadDemo() {
	const [items, setItems] = createSignal<CommentItem<string>[]>(initial);
	const [failNext, setFailNext] = createSignal(false);
	let posted = 0;

	// A fake server: a short wait, then success, or one failure when asked for.
	const send = (apply: (reply: LiveComment<string>) => void, body: string) => {
		const fail = failNext();
		setFailNext(false);
		return new Promise<void>((resolve, reject) => {
			setTimeout(() => {
				if (fail) {
					reject(new Error("offline"));
					return;
				}
				posted += 1;
				apply(comment(`new-${String(posted)}`, "You", body));
				resolve();
			}, 800);
		});
	};

	return (
		<DemoContainer title="CommentThread">
			<div class="demo-section" id="comment-thread-basic">
				<Button variant="secondary" size="sm" pressed={failNext()} onClick={() => setFailNext(!failNext())}>
					fail next send
				</Button>
				<CommentThread
					label="Seat booking thread"
					items={items()}
					renderBody={(body) => <p>{body}</p>}
					onReply={(parent, body) => send((reply) => setItems((list) => addReply(list, parent.id, reply)), body)}
					onComment={(body) => send((reply) => setItems((list) => [...list, reply]), body)}
					onDelete={(target) => {
						setItems((list) => markDeleted(list, target.id));
					}}
				/>
			</div>
		</DemoContainer>
	);
}

export default CommentThreadDemo;
