import {
	type JSX,
	splitProps,
	Show,
	onMount,
	onCleanup,
	createContext,
	useContext,
	createSignal,
	createUniqueId,
} from "solid-js";
import { Portal, isServer } from "solid-js/web";
import { Button } from "./button";

type ModalContextValue = {
	onClose: () => void;
	setTitleId: (id: string) => void;
};
const ModalContext = createContext<ModalContextValue>();

export type ModalPlacement = "center" | "sheet";

export type ModalProps = {
	open: boolean;
	onClose: () => void;
	placement?: ModalPlacement;
} & JSX.DialogHtmlAttributes<HTMLDialogElement>;

export type ModalHeaderProps = JSX.HTMLAttributes<HTMLDivElement>;
export type ModalTitleProps = JSX.HTMLAttributes<HTMLHeadingElement>;
export type ModalBodyProps = JSX.HTMLAttributes<HTMLDivElement>;
export type ModalFooterProps = JSX.HTMLAttributes<HTMLDivElement>;

const FOCUSABLE = [
	"a[href]",
	"button:not([disabled])",
	"input:not([disabled]):not([type='hidden'])",
	"select:not([disabled])",
	"textarea:not([disabled])",
	"[tabindex]:not([tabindex='-1'])",
	"[contenteditable='true']",
].join(",");

const focusablesIn = (root: HTMLElement): HTMLElement[] =>
	Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.closest("[hidden]") === null);

type DialogProps = {
	onClose: () => void;
	labelledBy: () => string | undefined;
	class: string;
	rest: JSX.DialogHtmlAttributes<HTMLDialogElement>;
	children: JSX.Element;
};

/** Mounted only while open, so its lifecycle is the modal's: trap on mount, restore on cleanup. */
function ModalDialog(props: DialogProps) {
	let dialog_ref: HTMLDialogElement | undefined;
	let opener: HTMLElement | null = null;

	const handleKeyDown = (e: KeyboardEvent) => {
		if (e.key === "Escape") {
			props.onClose();
			return;
		}
		if (e.key !== "Tab" || !dialog_ref) return;

		const focusables = focusablesIn(dialog_ref);
		if (focusables.length === 0) {
			e.preventDefault();
			dialog_ref.focus();
			return;
		}

		const first = focusables[0];
		const last = focusables[focusables.length - 1];
		const active = document.activeElement;
		const outside = !(active instanceof Node) || !dialog_ref.contains(active);

		if (e.shiftKey && (outside || active === first)) {
			e.preventDefault();
			last.focus();
			return;
		}
		if (!e.shiftKey && (outside || active === last)) {
			e.preventDefault();
			first.focus();
		}
	};

	onMount(() => {
		if (!dialog_ref) return;
		opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		document.addEventListener("keydown", handleKeyDown);
		const focusables = focusablesIn(dialog_ref);
		(focusables.length > 0 ? focusables[0] : dialog_ref).focus();
	});

	onCleanup(() => {
		if (isServer) return;
		document.removeEventListener("keydown", handleKeyDown);
		if (opener?.isConnected) opener.focus();
	});

	return (
		<dialog
			ref={(el) => (dialog_ref = el)}
			class={props.class}
			open
			aria-modal="true"
			aria-labelledby={props.labelledBy()}
			tabIndex={-1}
			{...props.rest}
		>
			{props.children}
		</dialog>
	);
}

/**
 * A modal dialog. While open, Tab and Shift+Tab cycle inside it, the first focusable
 * element receives focus, and focus returns to the opener on close. Escape and a click
 * on the scrim call `onClose`. The dialog is labelled by its `ModalTitle`. With
 * `placement="sheet"` it anchors to the bottom edge of the viewport.
 */
export function Modal(props: ModalProps) {
	const [local, rest] = splitProps(props, ["open", "onClose", "placement", "class", "children"]);
	const [titleId, setTitleId] = createSignal<string>();
	const placement = () => local.placement ?? "center";

	const handleOverlayClick = (e: MouseEvent) => {
		if (e.target === e.currentTarget) {
			local.onClose();
		}
	};

	const classes = () => `modal${placement() === "sheet" ? " modal-sheet" : ""} ${local.class ?? ""}`.trim();
	const labelledBy = () => rest["aria-labelledby"] ?? titleId();

	return (
		<Show when={local.open}>
			<Portal>
				<ModalContext.Provider
					value={{
						onClose: () => {
							local.onClose();
						},
						setTitleId,
					}}
				>
					<div class="overlay" data-placement={placement()} onClick={handleOverlayClick} role="presentation">
						<ModalDialog
							onClose={() => {
								local.onClose();
							}}
							labelledBy={labelledBy}
							class={classes()}
							rest={rest}
						>
							{local.children}
						</ModalDialog>
					</div>
				</ModalContext.Provider>
			</Portal>
		</Show>
	);
}

function CloseIcon() {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width="16"
			height="16"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<line x1="18" y1="6" x2="6" y2="18" />
			<line x1="6" y1="6" x2="18" y2="18" />
		</svg>
	);
}

export function ModalHeader(props: ModalHeaderProps) {
	const [local, rest] = splitProps(props, ["class", "children"]);
	const ctx = useContext(ModalContext);

	return (
		<div class={`modal-header ${local.class ?? ""}`.trim()} {...rest}>
			{local.children}
			<Show when={ctx}>
				{(modal) => (
					<Button
						variant="ghost"
						icon
						size="sm"
						class="modal-close"
						label="Close"
						aria-label="Close"
						onClick={() => {
							modal().onClose();
						}}
					>
						<CloseIcon />
					</Button>
				)}
			</Show>
		</div>
	);
}

export function ModalTitle(props: ModalTitleProps) {
	const [local, rest] = splitProps(props, ["class", "children", "id"]);
	const ctx = useContext(ModalContext);
	const fallbackId = createUniqueId();
	const id = () => local.id ?? fallbackId;
	ctx?.setTitleId(id());

	return (
		<h2 id={id()} class={`modal-title ${local.class ?? ""}`.trim()} {...rest}>
			{local.children}
		</h2>
	);
}

export function ModalBody(props: ModalBodyProps) {
	const [local, rest] = splitProps(props, ["class", "children"]);

	return (
		<div class={`modal-body ${local.class ?? ""}`.trim()} {...rest}>
			{local.children}
		</div>
	);
}

export function ModalFooter(props: ModalFooterProps) {
	const [local, rest] = splitProps(props, ["class", "children"]);

	return (
		<div class={`modal-footer ${local.class ?? ""}`.trim()} {...rest}>
			{local.children}
		</div>
	);
}
