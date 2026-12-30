import type { CommentItem, CommentRole, LiveComment } from "@f0rbit/ui";

/** The app decides what a body is; here it is plain text with an optional link inside it. */
export type Body = { text: string; link?: { label: string; href: string }; after?: string };

type Items = readonly CommentItem<Body>[];

const staff: CommentRole = { label: "Staff", variant: "info" };
const author: CommentRole = { label: "Author", variant: "info" };

// Fixed times: an app formats relative time once on the server, never from the browser clock.
const at = (text: string, time: string) => ({ text, iso: `2026-12-26T${time}:00Z`, title: `26 December 2026, ${time} UTC` });

const comment = (
	id: string,
	name: string,
	time: LiveComment<Body>["time"],
	text: string,
	extra: Partial<LiveComment<Body>> = {},
): LiveComment<Body> => ({ id, author: name, time, body: { text }, ...extra });

/** Maya's post: five levels, a long event key, a long name with a badge and Sam as a later sibling. */
export const blogItems = (): Items => [
	comment("maya", "Maya Chen", at("3h ago", "09:00"), "Can the same person hold two seats?", {
		replies: [
			comment("tom", "Tom Ellis", at("2h ago", "10:00"), "Yes, on a single booking.", {
				replies: [
					comment("ana", "Ana Díaz", at("2h ago", "10:20"), "What if only one of the seats is paid for?", {
						replies: [
							comment("tom-2", "Tom Ellis", at("1h ago", "11:00"), "The unpaid seat goes back on sale after fifteen minutes.", {
								replies: [
									comment(
										"alexandra",
										"Alexandra van den Berg-Montgomery",
										at("40m ago", "11:20"),
										"I can see booking.seat.released_after_payment_timeout_without_a_retry in the log.",
										{ role: author },
									),
								],
							}),
						],
					}),
				],
			}),
			comment("sam", "Sam Patel", at("30m ago", "11:30"), "We hit this on mobile too."),
		],
	}),
	comment("jo", "Jo Park", at("18m ago", "11:42"), "Does the same apply to group bookings?"),
];

/** Lena and Theo: a Staff badge, a link in a sentence and a comment its writer may delete. */
export const bookingItems = (): Items => [
	comment("lena", "Lena Park", at("1h ago", "11:00"), "", {
		body: {
			text: "Hi, can I move my booking to Saturday? I read the ",
			link: { label: "rescheduling policy", href: "#comment-thread-booking" },
			after: " but wasn't sure if it covers weekends.",
		},
		canDelete: true,
		replies: [
			comment("theo", "Theo West", at("40m ago", "11:20"), "Yes, weekends are fine. Which time on Saturday suits you?", {
				role: staff,
				replies: [
					comment("lena-2", "Lena Park", at("25m ago", "11:35"), "10:00 would be ideal, if it's still free.", {
						replies: [
							comment("theo-2", "Theo West", at("18m ago", "11:42"), "It is. I've moved your booking, so you're all set.", {
								role: staff,
							}),
						],
					}),
				],
			}),
		],
	}),
];

export const failingItems = (): Items => [
	comment("noor", "Noor Haddad", at("25m ago", "11:35"), "Can I bring a guest to the Friday session?"),
];

export const removedItems = (): Items => [
	{
		id: "removed",
		deleted: true,
		replies: [
			comment("kai", "Kai Brennan", at("2h ago", "10:00"), "I had the same question."),
			comment("priya", "Priya Raman", at("1h ago", "11:00"), "The answer is on the booking page now."),
		],
	},
];

export const readOnlyItems = (): Items => [
	comment("jonas", "Jonas Weber", at("1 day ago", "08:00"), "This room was closed for repairs.", {
		replies: [comment("grace", "Grace Liu", at("1 day ago", "08:30"), "Thanks for the notice.")],
	}),
];

const linked = (
	id: string,
	name: string,
	time: LiveComment<Body>["time"],
	text: string,
	extra: Partial<LiveComment<Body>> = {},
) => comment(id, name, { ...time, href: `#reading-${id}` }, text, extra);

/** A public discussion to read: permalinks, one long comment and a branch that starts closed. */
export const readingItems = (): Items => [
	linked(
		"restore",
		"Marta Kelly",
		at("5h ago", "07:00"),
		"Restore them. A nightly job loads the latest dump into an empty database and counts rows in the five tables we care about. It failed in its first week: the dump user had lost access to one schema months earlier and nobody had noticed.",
		{
			replies: [
				linked("compare", "Dev Souza", at("4h ago", "08:00"), "Do you compare the counts with production?", {
					replies: [
						linked(
							"yesterday",
							"Marta Kelly",
							at("4h ago", "08:10"),
							"With yesterday's restore. Production moves while you count, so we only alert when a table shrinks.",
							{
								role: author,
								replies: [
									linked("shrink", "Dev Souza", at("3h ago", "09:00"), "What about tables you prune on purpose?", {
										replies: [
											linked(
												"prune",
												"Marta Kelly",
												at("3h ago", "09:20"),
												"Those get a floor instead: fewer rows than last month's lowest day is an alert.",
											),
										],
									}),
								],
							},
						),
					],
				}),
				linked(
					"story",
					"Ifeoma Obi",
					at("3h ago", "09:30"),
					"We learned this the slow way. Our backups ran every night for two years and reported success every time.\n\nThen a disk failed, and the restore stopped halfway with an encoding error. The dump had been written with one client setting and the new server expected another. Nothing was lost in the end, but it took a weekend of editing a very large text file to prove that.\n\nNow a restore is part of the backup. If the copy can't be loaded and queried, the job is red, however happily the dump exited. It costs a small machine for twenty minutes a night, which is the cheapest thing we run.",
				),
			],
		},
	),
	linked(
		"lock",
		"Sam Lindqvist",
		at("4h ago", "08:30"),
		"Turn on object lock for the bucket. If your own credentials can delete a backup, so can whoever steals them.",
		{
			replies: [
				linked("cost", "Noor Haddad", at("2h ago", "10:00"), "Doesn't that get expensive?", {
					replies: [
						linked(
							"cheap",
							"Sam Lindqvist",
							at("2h ago", "10:15"),
							"Keep thirty days locked and let the rest expire. For a small database it's pennies.",
						),
					],
				}),
			],
		},
	),
	linked(
		"calm",
		"Priya Raman",
		at("1h ago", "11:00"),
		"Write the restore steps down while you're calm. Ours start with who to phone.",
	),
];

export const posted = (id: string, text: string): LiveComment<Body> =>
	comment(id, "You", at("just now", "12:00"), text, { canDelete: true });

export const addReply = (items: Items, parent_id: string, reply: CommentItem<Body>): Items =>
	items.map((item) => ({
		...item,
		replies: item.id === parent_id ? [...(item.replies ?? []), reply] : addReply(item.replies ?? [], parent_id, reply),
	}));

export const markDeleted = (items: Items, id: string): Items =>
	items.map((item) =>
		item.id === id
			? { id, deleted: true, replies: item.replies }
			: { ...item, replies: markDeleted(item.replies ?? [], id) },
	);

const timeout = (run: () => void) => {
	setTimeout(run, 800);
};

/**
 * The fake server. `schedule` decides when a request settles; `failNext` makes the next one
 * reject without applying its change.
 */
export const createFakeSender = (schedule: (run: () => void) => void = timeout) => {
	let failing = false;
	return {
		failNext: (value: boolean) => {
			failing = value;
		},
		send: (apply: () => void) => {
			const fail = failing;
			failing = false;
			return new Promise<void>((resolve, reject: (reason: Error) => void) => {
				schedule(() => {
					if (fail) {
						reject(new Error("offline"));
						return;
					}
					apply();
					resolve();
				});
			});
		},
	};
};
