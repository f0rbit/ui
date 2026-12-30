import { afterEach, describe, expect, test } from "bun:test";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { cleanup, fireEvent, flush, render, waitFor, within } from "../../test/solid";
import { AlertDialog, AlertDialogHost, confirmDialog, type AlertDialogTone } from "./alert-dialog";
import { Modal } from "./modal";

afterEach(cleanup);

function Harness(props: { tone?: AlertDialogTone; onConfirm?: () => void | Promise<void>; onCancel?: () => void }) {
	const [open, setOpen] = createSignal(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				open
			</button>
			<AlertDialog
				open={open()}
				title="Delete item?"
				description="This action cannot be undone."
				tone={props.tone}
				onConfirm={async () => {
					await props.onConfirm?.();
					setOpen(false);
				}}
				onCancel={() => {
					props.onCancel?.();
					setOpen(false);
				}}
			/>
		</>
	);
}

const renderAlert = (markup: () => JSX.Element) => {
	const rendered = render(markup);
	// The dialog is portalled to document.body, outside the render container.
	const screen = within(rendered.baseElement);
	return { screen, base: rendered.baseElement };
};

const openAlert = (markup: () => JSX.Element) => {
	const result = renderAlert(markup);
	fireEvent.click(result.screen.getByRole("button", { name: "open" }));
	return result;
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Records promise rejections the runtime would otherwise report as unhandled,
 * via the `process` and `window` `unhandledrejection` channels. Always call
 * `stop()` (ordered inline cleanup) before the assertions.
 */
const recordRejections = () => {
	const seen: Array<unknown> = [];
	const onProcess = (reason: unknown) => {
		seen.push(reason);
	};
	const onWindow = (event: PromiseRejectionEvent) => {
		seen.push(event.reason);
	};
	process.on("unhandledRejection", onProcess);
	window.addEventListener("unhandledrejection", onWindow);
	return {
		seen,
		stop: () => {
			process.off("unhandledRejection", onProcess);
			window.removeEventListener("unhandledrejection", onWindow);
		},
	};
};

/** No unhandled rejection may appear in the settle window after the flow ends. */
const expectNoRejections = async (recorded: ReturnType<typeof recordRejections>) => {
	await sleep(10);
	recorded.stop();
	expect(recorded.seen).toEqual([]);
};

describe("AlertDialog", () => {
	test("renders an alertdialog labelled by its title and described by its description", () => {
		const { screen } = openAlert(() => <Harness />);
		const dialog = screen.getByRole("alertdialog");
		const title = screen.getByText("Delete item?");
		expect(dialog.getAttribute("aria-labelledby")).toBe(title.id);
		const description = screen.getByText("This action cannot be undone.");
		expect(dialog.getAttribute("aria-describedby")).toBe(description.id);
	});

	test("focuses the Cancel button on open", () => {
		const { screen } = openAlert(() => <Harness />);
		expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
	});

	test("Escape cancels, never confirms", () => {
		let cancelled = false;
		let confirmed = false;
		const { screen } = openAlert(() => (
			<Harness
				onCancel={() => {
					cancelled = true;
				}}
				onConfirm={() => {
					confirmed = true;
				}}
			/>
		));
		fireEvent.keyDown(document, { key: "Escape" });
		expect(cancelled).toBe(true);
		expect(confirmed).toBe(false);
		expect(screen.queryByRole("alertdialog")).toBeNull();
	});

	test("a scrim click does not close the dialog", () => {
		const { screen, base } = openAlert(() => <Harness />);
		const overlay = base.querySelector<HTMLElement>(".overlay");
		fireEvent.click(overlay as HTMLElement);
		expect(screen.queryByRole("alertdialog")).not.toBeNull();
	});

	test("the confirm button awaits its promise and shows a loading state", async () => {
		const resolvers: Array<() => void> = [];
		const { screen } = openAlert(() => (
			<Harness
				onConfirm={() =>
					new Promise<void>((resolve) => {
						resolvers.push(resolve);
					})
				}
			/>
		));
		const confirmButton = screen.getByRole("button", { name: "Confirm" });
		fireEvent.click(confirmButton);
		await waitFor(() => {
			expect(confirmButton.getAttribute("aria-busy")).toBe("true");
		});
		expect(screen.queryByRole("alertdialog")).not.toBeNull();
		resolvers.at(0)?.();
		await waitFor(() => {
			expect(screen.queryByRole("alertdialog")).toBeNull();
		});
	});

	test("destructive tone styles the confirm button as secondary/error", () => {
		const { screen } = openAlert(() => <Harness tone="destructive" />);
		const confirmButton = screen.getByRole("button", { name: "Confirm" });
		expect(confirmButton.classList.contains("btn-secondary")).toBe(true);
		expect(confirmButton.classList.contains("btn-tone-error")).toBe(true);
	});

	test("the default tone uses a primary confirm button", () => {
		const { screen } = openAlert(() => <Harness />);
		expect(screen.getByRole("button", { name: "Confirm" }).classList.contains("btn-primary")).toBe(true);
	});

	test("custom labels override Confirm and Cancel", () => {
		let cancelled = false;
		const { screen } = renderAlert(() => (
			<AlertDialog
				open
				title="Delete item?"
				confirmLabel="Delete"
				cancelLabel="Keep it"
				onCancel={() => {
					cancelled = true;
				}}
			/>
		));
		fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
		expect(cancelled).toBe(true);
		expect(screen.queryByRole("button", { name: "Delete" })).not.toBeNull();
	});

	test("without a description there is no describedby and no paragraph", () => {
		const { screen } = renderAlert(() => <AlertDialog open title="Reset?" />);
		const dialog = screen.getByRole("alertdialog");
		expect(dialog.hasAttribute("aria-describedby")).toBe(false);
		expect(screen.queryByText("This action cannot be undone.")).toBeNull();
	});

	test("a rejected onConfirm shows the default inline error and keeps the dialog open", async () => {
		const recorded = recordRejections();
		const rejects: Array<(reason?: unknown) => void> = [];
		const { screen, base } = renderAlert(() => (
			<AlertDialog
				open
				title="Delete item?"
				onConfirm={() =>
					new Promise<void>((_resolve, reject) => {
						rejects.push(reject);
					})
				}
			/>
		));
		const confirmButton = screen.getByRole("button", { name: "Confirm" });
		fireEvent.click(confirmButton);
		await waitFor(() => {
			expect(confirmButton.getAttribute("aria-busy")).toBe("true");
		});
		rejects.at(0)?.(new Error("denied"));
		await waitFor(() => {
			expect(screen.getByRole("alert").textContent).toBe("That didn't work. Try again.");
		});
		expect(screen.queryByRole("alertdialog")).not.toBeNull();
		expect(confirmButton.getAttribute("aria-busy")).toBeNull();
		const button = base.querySelector<HTMLButtonElement>(".alert-dialog .btn-primary");
		expect(button?.disabled).toBe(false);
		await expectNoRejections(recorded);
	});

	test("a custom errorMessage renders in the alert region", async () => {
		const recorded = recordRejections();
		const { screen } = renderAlert(() => (
			<AlertDialog
				open
				title="Delete item?"
				errorMessage={(err) => <span>Failed: {String(err)}</span>}
				onConfirm={() => Promise.reject(new Error("quota exceeded"))}
			/>
		));
		fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
		await waitFor(() => {
			expect(screen.getByRole("alert").textContent).toBe("Failed: Error: quota exceeded");
		});
		await expectNoRejections(recorded);
	});

	test("an attempt keeps focus inside the dialog: parked on Cancel, back on the Confirm retry after a rejection", async () => {
		const recorded = recordRejections();
		const rejects: Array<(reason?: unknown) => void> = [];
		const { screen } = renderAlert(() => (
			<AlertDialog
				open
				title="Delete item?"
				onConfirm={() =>
					new Promise<void>((_resolve, reject) => {
						rejects.push(reject);
					})
				}
			/>
		));
		const cancelButton = screen.getByRole("button", { name: "Cancel" });
		const confirmButton = screen.getByRole("button", { name: "Confirm" });
		// The browser focuses the clicked button; happy-dom may not, so make the
		// disable-drop scenario explicit before the attempt starts.
		confirmButton.focus();
		fireEvent.click(confirmButton);
		// Disabling the busy Confirm must not leave focus on <body>: it parks on Cancel.
		expect(document.activeElement).toBe(cancelButton);
		rejects.at(0)?.(new Error("denied"));
		await waitFor(() => {
			expect(screen.getByRole("alert").textContent).toBe("That didn't work. Try again.");
		});
		// The error tells the user to try again, so the retry affordance takes focus.
		expect(document.activeElement).toBe(confirmButton);
		await expectNoRejections(recorded);
	});

	test("an onConfirm that reads a signal is untracked: a later write does not auto-retry", async () => {
		const recorded = recordRejections();
		const rejects: Array<(reason?: unknown) => void> = [];
		const calls: Array<string> = [];

		function Consumer() {
			const [profile, setProfile] = createSignal("stale");
			return (
				<>
					<button type="button" onClick={() => setProfile("fresh")}>
						bump
					</button>
					<AlertDialog
						open
						title="Deploy?"
						onConfirm={() => {
							calls.push(profile());
							return calls.length === 1
								? new Promise<void>((_resolve, reject) => {
										rejects.push(reject);
									})
								: Promise.resolve();
						}}
					/>
				</>
			);
		}

		const { screen } = renderAlert(() => <Consumer />);
		fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
		rejects.at(0)?.(new Error("denied"));
		await waitFor(() => {
			expect(screen.getByRole("alert").textContent).toBe("That didn't work. Try again.");
		});

		// A consumer-side write to a signal onConfirm read must not re-run the
		// attempt memo: no second call, the dialog stays in the error state.
		fireEvent.click(screen.getByRole("button", { name: "bump" }));
		expect(calls.length).toBe(1);
		expect(screen.queryByRole("alertdialog")).not.toBeNull();
		expect(screen.queryByRole("alert")).not.toBeNull();
		await expectNoRejections(recorded);
	});
});

const renderHost = () => {
	const rendered = render(() => <AlertDialogHost />);
	return { screen: within(rendered.baseElement), base: rendered.baseElement };
};

describe("confirmDialog", () => {
	test("resolves true after the confirm button is clicked", async () => {
		const { screen } = renderHost();
		const promise = confirmDialog({ title: "Deploy?", description: "Ship to production." });
		fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));
		expect(await promise).toBe(true);
	});

	test("resolves false on Cancel and on Escape", async () => {
		const { screen } = renderHost();
		const first = confirmDialog({ title: "Deploy?" });
		fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
		expect(await first).toBe(false);

		const second = confirmDialog({ title: "Deploy?" });
		// The dialog only exists once the write commits; flush before acting on it.
		flush();
		fireEvent.keyDown(document, { key: "Escape" });
		expect(await second).toBe(false);
	});

	test("a second call queues until the first resolves", async () => {
		const { screen } = renderHost();
		const resolvers: Array<() => void> = [];
		const first = confirmDialog({
			title: "first",
			onConfirm: () =>
				new Promise<void>((resolve) => {
					resolvers.push(resolve);
				}),
		});
		const second = confirmDialog({ title: "second" });
		await screen.findByText("first");
		expect(screen.queryByText("second")).toBeNull();

		fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
		expect(screen.queryByText("second")).toBeNull();
		resolvers.at(0)?.();
		expect(await first).toBe(true);
		await screen.findByText("second");

		fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
		expect(await second).toBe(false);
	});

	test("the dialog is gone between calls", async () => {
		const { screen } = renderHost();
		const promise = confirmDialog({ title: "done" });
		fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));
		expect(await promise).toBe(true);
		// The resolve and the close land in the same microtask chain; flush before asserting the DOM.
		flush();
		expect(screen.queryByRole("alertdialog")).toBeNull();
	});

	test("a call from an event handler shows the dialog and resolves after flush", async () => {
		const { screen } = renderHost();
		render(() => (
			<button
				type="button"
				onClick={() => {
					void confirmDialog({ title: "From handler" });
				}}
			>
				ask
			</button>
		));
		fireEvent.click(screen.getByRole("button", { name: "ask" }));
		const confirmButton = await screen.findByRole("button", { name: "Confirm" });
		fireEvent.click(confirmButton);
		await waitFor(() => {
			expect(screen.queryByRole("alertdialog")).toBeNull();
		});
	});

	test("a rejection shows the error, does not resolve, and a retry succeeds", async () => {
		const recorded = recordRejections();
		const { screen, base } = renderHost();
		const rejects: Array<(reason?: unknown) => void> = [];
		let attempts = 0;
		const promise = confirmDialog({
			title: "Deploy?",
			onConfirm: () =>
				new Promise<void>((resolve, reject) => {
					attempts += 1;
					// The first attempt rejects on demand; the retry succeeds at once.
					if (attempts === 1) rejects.push(reject);
					else resolve();
				}),
		});
		const confirmButton = await screen.findByRole("button", { name: "Confirm" });
		fireEvent.click(confirmButton);
		await waitFor(() => {
			expect(confirmButton.getAttribute("aria-busy")).toBe("true");
		});
		rejects.at(0)?.(new Error("denied"));
		await waitFor(() => {
			expect(screen.getByRole("alert").textContent).toBe("That didn't work. Try again.");
		});
		expect(screen.queryByRole("alertdialog")).not.toBeNull();
		const settled = await Promise.race([promise.then(() => true), sleep(20).then(() => false)]);
		expect(settled).toBe(false);
		expect(confirmButton.getAttribute("aria-busy")).toBeNull();
		const button = base.querySelector<HTMLButtonElement>(".alert-dialog .btn-primary");
		expect(button?.disabled).toBe(false);

		fireEvent.click(confirmButton);
		expect(await promise).toBe(true);
		flush();
		expect(screen.queryByRole("alertdialog")).toBeNull();
		await expectNoRejections(recorded);
	});

	test("Cancel after an error resolves false", async () => {
		const recorded = recordRejections();
		const { screen } = renderHost();
		const rejects: Array<(reason?: unknown) => void> = [];
		const promise = confirmDialog({
			title: "Deploy?",
			onConfirm: () =>
				new Promise<void>((_resolve, reject) => {
					rejects.push(reject);
				}),
		});
		const confirmButton = await screen.findByRole("button", { name: "Confirm" });
		fireEvent.click(confirmButton);
		await waitFor(() => {
			expect(confirmButton.getAttribute("aria-busy")).toBe("true");
		});
		rejects.at(0)?.(new Error("denied"));
		await waitFor(() => {
			expect(screen.queryByRole("alert")).not.toBeNull();
		});
		fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
		expect(await promise).toBe(false);
		flush();
		expect(screen.queryByRole("alertdialog")).toBeNull();
		await expectNoRejections(recorded);
	});

	test("the queue still works when the first dialog's onConfirm rejects", async () => {
		const recorded = recordRejections();
		const { screen } = renderHost();
		const rejects: Array<(reason?: unknown) => void> = [];
		const first = confirmDialog({
			title: "first",
			onConfirm: () =>
				new Promise<void>((_resolve, reject) => {
					rejects.push(reject);
				}),
		});
		const second = confirmDialog({ title: "second" });
		await screen.findByText("first");
		expect(screen.queryByText("second")).toBeNull();

		fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
		rejects.at(0)?.(new Error("denied"));
		await waitFor(() => {
			expect(screen.queryByRole("alert")).not.toBeNull();
		});
		fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
		expect(await first).toBe(false);
		await screen.findByText("second");
		expect(screen.queryByRole("alert")).toBeNull();

		fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
		expect(await second).toBe(true);
		await expectNoRejections(recorded);
	});
});

const pressEnter = (el: Element) => fireEvent.keyDown(el, { key: "Enter" });

describe("AlertDialog body hooks", () => {
	test("without the new props the body is exactly the description and the error region", () => {
		const { screen } = renderAlert(() => <AlertDialog open title="Delete?" description="Gone for good." />);
		const body = screen.getByRole("alertdialog").querySelector(".modal-body");
		expect(body?.children.length).toBe(1);
		expect(body?.firstElementChild?.className).toBe("alert-dialog-description");
		const confirm = screen.getByRole("button", { name: "Confirm" });
		expect(confirm.hasAttribute("disabled")).toBe(false);
		expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
	});

	test("children render between the description and the error region", () => {
		const { screen } = renderAlert(() => (
			<AlertDialog open title="Delete?" description="Gone for good.">
				<input aria-label="reason" />
			</AlertDialog>
		));
		const body = screen.getByRole("alertdialog").querySelector(".modal-body");
		const tags = [...(body?.children ?? [])].map((el) => el.tagName);
		expect(tags).toEqual(["P", "INPUT"]);
	});

	test("Enter in a text input confirms; other targets, keys and absent children do nothing", () => {
		let confirmed = 0;
		const onConfirm = () => {
			confirmed += 1;
		};
		const { screen } = renderAlert(() => (
			<AlertDialog open title="Delete?" onConfirm={onConfirm}>
				<input aria-label="reason" />
				<input aria-label="agree" type="checkbox" />
			</AlertDialog>
		));
		fireEvent.keyDown(screen.getByLabelText("reason"), { key: "a" });
		expect(confirmed).toBe(0);
		pressEnter(screen.getByLabelText("agree"));
		expect(confirmed).toBe(0);
		pressEnter(screen.getByLabelText("reason"));
		expect(confirmed).toBe(1);

		const bare = renderAlert(() => <AlertDialog open title="Bare?" onConfirm={onConfirm} />);
		pressEnter(bare.screen.getAllByRole("button", { name: "Cancel" }).at(-1) as HTMLElement);
		expect(confirmed).toBe(1);
	});

	test("Enter cancels its default and is ignored while an attempt is pending", async () => {
		const resolvers: Array<() => void> = [];
		let calls = 0;
		const { screen } = renderAlert(() => (
			<AlertDialog
				open
				title="Delete?"
				onConfirm={() =>
					new Promise<void>((resolve) => {
						calls += 1;
						resolvers.push(resolve);
					})
				}
			>
				<input aria-label="reason" />
			</AlertDialog>
		));
		const input = screen.getByLabelText("reason");
		expect(pressEnter(input)).toBe(false);
		await waitFor(() => {
			expect(screen.getByRole("button", { name: "Confirm" }).getAttribute("aria-busy")).toBe("true");
		});
		pressEnter(input);
		expect(calls).toBe(1);
		resolvers.at(0)?.();
		await sleep(0);
	});

	test("confirmDisabled disables the button and blocks the click and Enter", () => {
		let confirmed = 0;
		const [disabled, setDisabled] = createSignal(true);
		const { screen } = renderAlert(() => (
			<AlertDialog
				open
				title="Delete?"
				confirmDisabled={disabled()}
				onConfirm={() => {
					confirmed += 1;
				}}
			>
				<input aria-label="reason" />
			</AlertDialog>
		));
		const confirm = screen.getByRole("button", { name: "Confirm" });
		expect(confirm.hasAttribute("disabled")).toBe(true);
		fireEvent.click(confirm);
		pressEnter(screen.getByLabelText("reason"));
		expect(confirmed).toBe(0);

		setDisabled(false);
		flush();
		expect(confirm.hasAttribute("disabled")).toBe(false);
		pressEnter(screen.getByLabelText("reason"));
		expect(confirmed).toBe(1);
	});

	test("initialFocus overrides the Cancel default", () => {
		const { screen } = renderAlert(() => (
			<AlertDialog open title="Delete?" initialFocus={() => document.getElementById("code")}>
				<input id="code" aria-label="code" />
			</AlertDialog>
		));
		expect(document.activeElement).toBe(screen.getByLabelText("code"));
	});

	test("retryFocus takes focus after a failed attempt, once the controls are re-enabled", async () => {
		const recorded = recordRejections();
		const rejects: Array<(reason?: unknown) => void> = [];
		const fields: Array<HTMLInputElement> = [];
		const { screen } = renderAlert(() => (
			<AlertDialog
				open
				title="Delete?"
				retryFocus={() => fields.at(0)}
				onConfirm={() =>
					new Promise<void>((_resolve, reject) => {
						rejects.push(reject);
					})
				}
			>
				<input aria-label="code" ref={(el) => fields.push(el)} />
			</AlertDialog>
		));
		fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
		rejects.at(0)?.(new Error("denied"));
		await waitFor(() => {
			expect(screen.getByRole("alert").textContent).toBe("That didn't work. Try again.");
		});
		expect(document.activeElement === fields.at(0)).toBe(true);
		await expectNoRejections(recorded);
	});

	test("a disabled retryFocus target waits for the flush that enables it", async () => {
		const recorded = recordRejections();
		const rejects: Array<(reason?: unknown) => void> = [];
		const [locked, setLocked] = createSignal(true);
		const fields: Array<HTMLInputElement> = [];
		const { screen } = renderAlert(() => (
			<AlertDialog
				open
				title="Delete?"
				retryFocus={() => fields.at(0)}
				onConfirm={() =>
					new Promise<void>((_resolve, reject) => {
						rejects.push(reject);
					})
				}
			>
				<input aria-label="code" disabled={locked()} ref={(el) => fields.push(el)} />
			</AlertDialog>
		));
		fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
		rejects.at(0)?.(new Error("denied"));
		await waitFor(() => {
			expect(screen.queryByRole("alert")).not.toBeNull();
		});
		expect(document.activeElement === fields.at(0)).toBe(false);
		setLocked(false);
		flush();
		await waitFor(() => {
			expect(document.activeElement === fields.at(0)).toBe(true);
		});
		await expectNoRejections(recorded);
	});
});

describe("AlertDialog over a Modal", () => {
	test("a pending attempt blocks Escape without the outer Modal closing", async () => {
		const resolvers: Array<() => void> = [];
		let outer_closed = 0;
		const [asking, setAsking] = createSignal(false);
		const { screen } = renderAlert(() => (
			<Modal
				open
				onClose={() => {
					outer_closed += 1;
				}}
			>
				<button type="button" onClick={() => setAsking(true)}>
					open
				</button>
				<AlertDialog
					open={asking()}
					title="Delete?"
					onCancel={() => setAsking(false)}
					onConfirm={() =>
						new Promise<void>((resolve) => {
							resolvers.push(resolve);
						})
					}
				/>
			</Modal>
		));
		fireEvent.click(screen.getByRole("button", { name: "open" }));
		fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
		await waitFor(() => {
			expect(screen.getByRole("button", { name: "Confirm" }).getAttribute("aria-busy")).toBe("true");
		});
		fireEvent.keyDown(document, { key: "Escape" });
		expect(outer_closed).toBe(0);
		expect(screen.queryByRole("alertdialog")).not.toBeNull();
		resolvers.at(0)?.();
		await sleep(0);
	});

	test("confirmDialog() from inside a Modal: Escape cancels only the confirmation", async () => {
		let outer_closed = 0;
		render(() => <AlertDialogHost />);
		const { screen } = renderAlert(() => (
			<Modal
				open
				onClose={() => {
					outer_closed += 1;
				}}
			>
				<p>draft</p>
			</Modal>
		));
		const answer = confirmDialog({ title: "Discard?" });
		flush();
		fireEvent.keyDown(document, { key: "Escape" });
		expect(await answer).toBe(false);
		expect(outer_closed).toBe(0);
		expect(screen.getByRole("dialog")).not.toBeNull();
	});
});

describe("AlertDialog markup without the new props", () => {
	test("is byte-identical to the markup before the body hooks", () => {
		const screen = render(() => <AlertDialog open title="T" description="D" onConfirm={() => {}} />);
		const normalised = screen.baseElement.innerHTML.replace(/(\w+)-\d+/g, "$1-N");
		// Captured from 042d0fc, before children/initialFocus/retryFocus/confirmDisabled existed.
		expect(normalised).toBe(
			'<div></div><div class="overlay" role="presentation" data-placement="center"><dialog class="modal alert-dialog" open="" aria-modal="true" role="alertdialog" aria-describedby="cl-N" tabindex="-1" aria-labelledby="cl-N"><div class="modal-header"><h2 id="cl-N" class="modal-title">T</h2></div><div class="modal-body"><p class="alert-dialog-description" id="cl-N">D</p></div><div class="modal-footer"><button class="btn btn-secondary" type="button"><span class="btn-label">Cancel</span></button><button class="btn btn-primary" type="button"><span class="btn-label">Confirm</span></button></div></dialog></div>',
		);
	});
});
