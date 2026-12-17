import { type JSX, splitProps, Show, createSignal, createUniqueId } from "solid-js";
import { isServer } from "solid-js/web";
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
	// `onClose` is omitted: the dialog's close is the cancel path and stays internal.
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
	const [local, rest] = splitProps(props, [
		"open",
		"title",
		"description",
		"confirmLabel",
		"cancelLabel",
		"tone",
		"onConfirm",
		"onCancel",
		"class",
	]);
	const [pending, setPending] = createSignal(false);
	const [failed, setFailed] = createSignal(false);
	const descriptionId = createUniqueId();
	const destructive = () => local.tone === "destructive";

	let cancel_ref: HTMLButtonElement | undefined;

	const handleCancel = () => {
		if (pending()) return;
		local.onCancel?.();
	};

	const handleConfirm = () => {
		if (pending()) return;
		setPending(true);
		setFailed(false);
		// A rejection re-enables Confirm and shows the retry line; the dialog stays open.
		void Promise.resolve(local.onConfirm?.()).then(
			() => setPending(false),
			() => {
				setFailed(true);
				setPending(false);
			},
		);
	};

	return (
		<Modal
			open={local.open}
			onClose={handleCancel}
			dismissOnScrim={false}
			{...rest}
			role="alertdialog"
			aria-describedby={local.description !== undefined ? descriptionId : undefined}
			initialFocus={() => cancel_ref}
			class={`alert-dialog ${local.class ?? ""}`.trim()}
		>
			<div class="modal-header">
				<ModalTitle>{local.title}</ModalTitle>
			</div>
			<ModalBody>
				<Show when={local.description !== undefined}>
					<p class="alert-dialog-description" id={descriptionId}>
						{local.description}
					</p>
				</Show>
				<Show when={failed()}>
					<p class="alert-dialog-error" role="alert">
						That didn't work. Try again.
					</p>
				</Show>
			</ModalBody>
			<ModalFooter>
				<Button variant="secondary" type="button" ref={(el) => (cancel_ref = el)} onClick={handleCancel}>
					{local.cancelLabel ?? DEFAULT_CANCEL_LABEL}
				</Button>
				<Button
					variant={destructive() ? "secondary" : "primary"}
					tone={destructive() ? "error" : undefined}
					type="button"
					loading={pending()}
					onClick={handleConfirm}
				>
					{local.confirmLabel ?? DEFAULT_CONFIRM_LABEL}
				</Button>
			</ModalFooter>
		</Modal>
	);
}

type ConfirmItem = {
	options: ConfirmDialogOptions;
	resolve: (confirmed: boolean) => void;
};

const [activeConfirm, setActiveConfirm] = createSignal<ConfirmItem>();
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
		if (activeConfirm()) {
			queuedConfirms.push(item);
		} else {
			setActiveConfirm(item);
		}
	});
}

function finishConfirm(confirmed: boolean): void {
	const item = activeConfirm();
	if (!item) return;
	item.resolve(confirmed);
	setActiveConfirm(queuedConfirms.shift());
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
						// A rejection propagates to AlertDialog, which keeps the dialog open for a retry.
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
