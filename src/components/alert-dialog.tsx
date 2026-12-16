import { Show, createSignal, createUniqueId, omit } from "solid-js";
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
	/** May return a promise; the confirm button shows a loading state until it settles. */
	onConfirm?: () => void | Promise<void>;
	onCancel?: () => void;
	// `onClose` is omitted: it collides with the native <dialog> close event, and the
	// dialog's close is the cancel path, which stays internal.
} & Omit<JSX.DialogHtmlAttributes<HTMLDialogElement>, "onClose">;

export type ConfirmDialogOptions = Omit<AlertDialogProps, "open" | "onConfirm" | "onCancel"> & {
	/** May return a promise; the confirm button shows a loading state until it settles. */
	onConfirm?: () => void | Promise<void>;
	onCancel?: () => void;
};

const DEFAULT_CONFIRM_LABEL = "Confirm";
const DEFAULT_CANCEL_LABEL = "Cancel";

/**
 * A modal confirmation dialog: `role="alertdialog"`, labelled by its title, described
 * by its description. The scrim never closes it and there is no × — the only ways out
 * are the two buttons and Escape, which cancels. Focus lands on the Cancel button.
 * The dialog is controlled via `open`; a confirming caller closes it after
 * `onConfirm` settles.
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
		"class",
	);
	const [pending, setPending] = createSignal(false);
	const descriptionId = createUniqueId();
	const destructive = () => props.tone === "destructive";

	let cancel_ref: HTMLButtonElement | undefined;

	const handleCancel = () => {
		if (pending()) return;
		props.onCancel?.();
	};

	const handleConfirm = () => {
		if (pending()) return;
		setPending(true);
		// `finally` resets the loading state even when the consumer's promise rejects.
		void Promise.resolve(props.onConfirm?.()).finally(() => setPending(false));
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
			<div class="modal-header">
				<ModalTitle>{props.title}</ModalTitle>
			</div>
			<ModalBody>
				<Show when={props.description !== undefined}>
					<p class="alert-dialog-description" id={descriptionId}>
						{props.description}
					</p>
				</Show>
			</ModalBody>
			<ModalFooter>
				<Button variant="secondary" type="button" ref={(el) => (cancel_ref = el)} onClick={handleCancel}>
					{props.cancelLabel ?? DEFAULT_CANCEL_LABEL}
				</Button>
				<Button
					variant={destructive() ? "secondary" : "primary"}
					tone={destructive() ? "error" : undefined}
					type="button"
					loading={pending()}
					onClick={handleConfirm}
				>
					{props.confirmLabel ?? DEFAULT_CONFIRM_LABEL}
				</Button>
			</ModalFooter>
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
 * resolves `true` after `onConfirm` settles, `false` on Cancel or Escape. On the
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
	return (
		<Show when={activeConfirm()}>
			{(item) => (
				<AlertDialog
					{...item().options}
					open
					onConfirm={() =>
						Promise.resolve(item().options.onConfirm?.()).then(() => {
							finishConfirm(true);
						})
					}
					onCancel={() => {
						item().options.onCancel?.();
						finishConfirm(false);
					}}
				/>
			)}
		</Show>
	);
}
