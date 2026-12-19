import {
	Errored,
	Loading,
	Show,
	createEffect,
	createMemo,
	createSignal,
	createUniqueId,
	isPending,
	omit,
	onFlush,
	untrack,
} from "solid-js";
import { isServer, type JSX } from "@solidjs/web";
import { Button } from "./button";
import { Modal, ModalBody, ModalFooter, ModalTitle, type ModalInitialFocus } from "./modal";
import { slot } from "./slot";

export type AlertDialogTone = "default" | "destructive";

export type AlertDialogProps = {
	open: boolean;
	title: string;
	description?: string;
	confirmLabel?: string;
	cancelLabel?: string;
	/** `"destructive"` renders the confirm button as `variant="secondary" tone="error"`. Default `"default"`. */
	tone?: AlertDialogTone;
	/**
	 * May return a promise; the confirm button shows its loading state while it is in
	 * flight. A rejection shows an inline error (see `errorMessage`) and keeps the
	 * dialog open so Confirm can retry.
	 */
	onConfirm?: () => void | Promise<void>;
	onCancel?: () => void;
	/** Renders the inline error shown when `onConfirm` rejects. Default: "That didn't work. Try again.". */
	errorMessage?: (error: unknown) => JSX.Element;
	/**
	 * Body content, after the description and before the error region. While it is passed,
	 * Enter in a single-line text input inside it runs the Confirm path (ignored while an
	 * attempt is pending or `confirmDisabled` is set).
	 */
	children?: JSX.Element;
	/** Where focus lands on open. Default: the Cancel button. */
	initialFocus?: ModalInitialFocus;
	/** The focus target after a failed attempt, resolved once the controls are re-enabled. Default: the Confirm button. */
	retryFocus?: () => HTMLElement | undefined;
	/** Disables Confirm; the click and Enter paths both honour it. */
	confirmDisabled?: boolean;
	// `onClose` is omitted: it collides with the native <dialog> close event, and the
	// dialog's close is the cancel path, which stays internal.
} & Omit<JSX.DialogHtmlAttributes<HTMLDialogElement>, "onClose">;

export type ConfirmDialogOptions = Omit<AlertDialogProps, "open" | "onConfirm" | "onCancel"> & {
	/** May return a promise; the confirm button shows its loading state while it is in flight. */
	onConfirm?: () => void | Promise<void>;
	onCancel?: () => void;
};

const DEFAULT_CONFIRM_LABEL = "Confirm";
const DEFAULT_CANCEL_LABEL = "Cancel";
const DEFAULT_ERROR_MESSAGE = "That didn't work. Try again.";
const TEXT_INPUT_TYPES = new Set(["text", "search", "email", "url", "tel", "password", "number"]);

/**
 * A modal confirmation dialog: `role="alertdialog"`, labelled by its title, described
 * by its description. The scrim never closes it and there is no × — the only ways out
 * are the two buttons and Escape, which cancels. Focus lands on the Cancel button.
 * The dialog is controlled via `open`; a confirming caller closes it after
 * `onConfirm` settles. A rejected `onConfirm` shows an inline error and keeps the
 * dialog open; Confirm retries, Cancel and Escape still resolve the cancel path.
 * Focus never leaves the dialog: while an attempt is pending it parks on Cancel
 * (the busy Confirm gets disabled), and when an attempt settles with an error it
 * moves to the Confirm retry.
 */
export function AlertDialog(props: AlertDialogProps) {
	const rest = omit(
		props,
		"open",
		"title",
		"description",
		"confirmLabel",
		"cancelLabel",
		"tone",
		"onConfirm",
		"onCancel",
		"errorMessage",
		"children",
		"initialFocus",
		"retryFocus",
		"confirmDisabled",
		"class",
	);
	const body = slot(() => props.children);
	const [attempt, setAttempt] = createSignal(0);
	// The confirm attempt lives in the graph: the memo returns `onConfirm`'s promise,
	// so a rejection is caught here and surfaces through the <Errored> region — never
	// as an unhandled rejection. Attempt 0 answers synchronously (no promise), so
	// nothing is pending before the first click and nothing suspends at mount.
	// `onConfirm` runs untracked: its internal signal reads must never become
	// dependencies, or a consumer that reads and writes a signal would re-run the
	// attempt on its own write — an auto-retry.
	const outcome = createMemo((): "confirmed" | undefined | Promise<"confirmed"> => {
		if (attempt() === 0) return undefined;
		const pendingAttempt = Promise.resolve(untrack(() => props.onConfirm?.()));
		// Settle path (mirrors toastPromise's settle writes): a failed attempt brings
		// focus back to the Confirm retry — disabling the busy Confirm dropped its
		// focus to <body>. `onFlush` runs the refocus after the flush that re-enables
		// the button commits, since a disabled button cannot take focus.
		pendingAttempt.then(undefined, () => {
			onFlush(refocusConfirm);
		});
		return pendingAttempt.then(() => "confirmed");
	});
	// A reopened controlled dialog is a fresh session: dropping the attempt also
	// clears the previous run's error and loading state.
	createEffect(
		() => props.open,
		(is_open) => {
			if (!is_open) setAttempt(0);
		},
	);
	const descriptionId = createUniqueId();
	const destructive = () => props.tone === "destructive";

	let cancel_ref: HTMLButtonElement | undefined;
	let confirm_ref: HTMLButtonElement | undefined;

	/**
	 * The retry affordance after a failed attempt. The un-disable commit may still be
	 * in flight when the settle handler runs and a disabled button cannot take focus,
	 * so a still-busy target waits for the next flush to commit.
	 */
	const refocusConfirm = () => {
		const target = props.retryFocus?.() ?? confirm_ref;
		if (!target?.isConnected) return;
		if (target.matches(":disabled")) onFlush(refocusConfirm);
		else target.focus();
	};

	const handleCancel = () => {
		if (isPending(() => outcome())) return;
		props.onCancel?.();
	};

	const handleConfirm = () => {
		if (props.confirmDisabled || isPending(() => outcome())) return;
		// Disabling the busy Confirm on commit would drop its focus to <body>: park it
		// on Cancel (which stays enabled) so focus never leaves the dialog while the
		// attempt is in flight. The failed-attempt settle path moves it back.
		if (document.activeElement === confirm_ref) cancel_ref?.focus();
		setAttempt(attempt() + 1);
	};

	// Native, not delegated: Modal's Escape lives on `document`, and a delegated handler
	// would run there too. Only single-line text inputs submit; the slot gates it so a
	// dialog without a body is unchanged.
	const handleBodyKey = (event: KeyboardEvent) => {
		if (event.key !== "Enter" || event.isComposing) return;
		if (!(event.target instanceof HTMLInputElement) || !TEXT_INPUT_TYPES.has(event.target.type)) return;
		if (!body.filled()) return;
		event.preventDefault();
		handleConfirm();
	};

	return (
		<Modal
			open={props.open}
			onClose={handleCancel}
			dismissOnScrim={false}
			{...rest}
			role="alertdialog"
			aria-describedby={props.description !== undefined ? descriptionId : undefined}
			initialFocus={props.initialFocus ?? (() => cancel_ref)}
			class={["alert-dialog", props.class]}
		>
			{/* The boundary owns every read of the attempt's outcome: at mount attempt 0 has
			    already settled, so the content renders once and afterwards the boundary HOLDS
			    it while a new attempt is in flight — `isPending` inside it flips meanwhile. */}
			<Loading fallback={null}>
				<div class="modal-header">
					<ModalTitle>{props.title}</ModalTitle>
				</div>
				<ModalBody
					ref={(el) => {
						el.addEventListener("keydown", handleBodyKey);
					}}
				>
					<Show when={props.description !== undefined}>
						<p class="alert-dialog-description" id={descriptionId}>
							{props.description}
						</p>
					</Show>
					<Show when={body.filled()}>{body()}</Show>
					<Errored
						fallback={(err) => (
							<div class="alert-dialog-error" role="alert">
								{props.errorMessage ? props.errorMessage(err()) : DEFAULT_ERROR_MESSAGE}
							</div>
						)}
					>
						{/* The read surfaces the memo's rejection to the <Errored> region; on
						    success the confirming caller closes the dialog, so nothing renders. */}
						<Show when={outcome()}>{null}</Show>
					</Errored>
				</ModalBody>
				<ModalFooter>
					<Button variant="secondary" type="button" ref={(el) => (cancel_ref = el)} onClick={handleCancel}>
						{props.cancelLabel ?? DEFAULT_CANCEL_LABEL}
					</Button>
					<Button
						variant={destructive() ? "secondary" : "primary"}
						tone={destructive() ? "error" : undefined}
						type="button"
						ref={(el) => (confirm_ref = el)}
						disabled={props.confirmDisabled}
						loading={isPending(() => outcome())}
						onClick={handleConfirm}
					>
						{props.confirmLabel ?? DEFAULT_CONFIRM_LABEL}
					</Button>
				</ModalFooter>
			</Loading>
		</Modal>
	);
}

type ConfirmItem = {
	options: ConfirmDialogOptions;
	resolve: (confirmed: boolean) => void;
};

// The queue decision reads the plain `current_confirm` mirror, not the signal: under
// Solid 2 a signal read returns the last committed value, and two back-to-back
// `confirmDialog()` calls in one frame would otherwise queue in the wrong order.
const [activeConfirm, setActiveConfirm] = createSignal<ConfirmItem>();
let current_confirm: ConfirmItem | undefined;
const queuedConfirms: ConfirmItem[] = [];

/**
 * Imperative confirm, mirroring `toast()`/`<Toaster />`: call it anywhere, mount one
 * `<AlertDialogHost />` near the root. Calls are queued and shown one at a time;
 * resolves `true` after `onConfirm` settles, `false` on Cancel or Escape — including
 * after a rejection. It never hangs, and there's no unhandled rejection. On the
 * server it resolves `false`.
 */
export function confirmDialog(options: ConfirmDialogOptions): Promise<boolean> {
	if (isServer) return Promise.resolve(false);
	return new Promise((resolve) => {
		const item: ConfirmItem = { options, resolve };
		if (current_confirm) {
			queuedConfirms.push(item);
		} else {
			current_confirm = item;
			setActiveConfirm(item);
		}
	});
}

function finishConfirm(confirmed: boolean): void {
	const item = current_confirm;
	if (!item) return;
	item.resolve(confirmed);
	current_confirm = queuedConfirms.shift();
	setActiveConfirm(current_confirm);
}

/** The imperative-confirm region. Mount once per page; `confirmDialog()` feeds it. */
export function AlertDialogHost() {
	// Keyed: each queued dialog is a fresh <AlertDialog> session, so one item's
	// attempt state (loading/error) can never leak into the next.
	return (
		<Show when={activeConfirm()} keyed>
			{(item) => (
				<AlertDialog
					{...item.options}
					open
					onConfirm={async () => {
						await item.options.onConfirm?.();
						// Success only — a rejection is surfaced by the <Errored> region.
						finishConfirm(true);
					}}
					onCancel={() => {
						item.options.onCancel?.();
						finishConfirm(false);
					}}
				/>
			)}
		</Show>
	);
}
