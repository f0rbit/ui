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
} from "solid-js";
import { isServer, type JSX } from "@solidjs/web";
import { Button } from "./button";
import { Modal, ModalBody, ModalFooter, ModalTitle } from "./modal";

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

/**
 * A modal confirmation dialog: `role="alertdialog"`, labelled by its title, described
 * by its description. The scrim never closes it and there is no × — the only ways out
 * are the two buttons and Escape, which cancels. Focus lands on the Cancel button.
 * The dialog is controlled via `open`; a confirming caller closes it after
 * `onConfirm` settles. A rejected `onConfirm` shows an inline error and keeps the
 * dialog open; Confirm retries, Cancel and Escape still resolve the cancel path.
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
		"class",
	);
	const [attempt, setAttempt] = createSignal(0);
	// The confirm attempt lives in the graph: the memo returns `onConfirm`'s promise,
	// so a rejection is caught here and surfaces through the <Errored> region — never
	// as an unhandled rejection. Attempt 0 answers synchronously (no promise), so
	// nothing is pending before the first click and nothing suspends at mount.
	const outcome = createMemo((): "confirmed" | undefined | Promise<"confirmed"> => {
		if (attempt() === 0) return undefined;
		return Promise.resolve(props.onConfirm?.()).then(() => "confirmed");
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

	const handleCancel = () => {
		if (isPending(() => outcome())) return;
		props.onCancel?.();
	};

	const handleConfirm = () => {
		if (isPending(() => outcome())) return;
		setAttempt(attempt() + 1);
	};

	return (
		<Modal
			open={props.open}
			onClose={handleCancel}
			dismissOnScrim={false}
			{...rest}
			role="alertdialog"
			aria-describedby={props.description !== undefined ? descriptionId : undefined}
			initialFocus={() => cancel_ref}
			class={["alert-dialog", props.class]}
		>
			{/* The boundary owns every read of the attempt's outcome: at mount attempt 0 has
			    already settled, so the content renders once and afterwards the boundary HOLDS
			    it while a new attempt is in flight — `isPending` inside it flips meanwhile. */}
			<Loading fallback={null}>
				<div class="modal-header">
					<ModalTitle>{props.title}</ModalTitle>
				</div>
				<ModalBody>
					<Show when={props.description !== undefined}>
						<p class="alert-dialog-description" id={descriptionId}>
							{props.description}
						</p>
					</Show>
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
