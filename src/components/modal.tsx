import { Show, createContext, createSignal, createUniqueId, omit, onSettled, useContext } from "solid-js";
import { Portal, isServer, type JSX } from "@solidjs/web";
import { Button } from "./button";
import { IconClose } from "./icon";

type ModalContextValue = {
	onClose: () => void;
	setTitleId: (id: string) => void;
};
const ModalContext = createContext<ModalContextValue | null>(null);

export type ModalPlacement = "center" | "sheet" | "full" | "start" | "end";

/**
 * Where focus lands when the modal opens. `"dialog"` focuses the dialog element itself;
 * a getter focuses its result, falling through to the default when it returns null or
 * undefined. The default order is an element with `autofocus`, then the first focusable
 * that isn't the header's ×, then the dialog — the × is never the default target.
 */
export type ModalInitialFocus = "dialog" | (() => HTMLElement | null | undefined);

export type ModalProps = {
	open: boolean;
	onClose: () => void;
	placement?: ModalPlacement;
	initialFocus?: ModalInitialFocus;
	/** Whether a click on the scrim closes the modal. Alert dialogs keep it `false`. Default true. */
	dismissOnScrim?: boolean;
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

const resolveInitial = (root: HTMLElement, initial_focus: ModalInitialFocus | undefined): HTMLElement => {
	if (initial_focus === "dialog") return root;
	if (typeof initial_focus === "function") {
		const target = initial_focus();
		if (target) return target;
	}
	return (
		root.querySelector<HTMLElement>("[autofocus]") ??
		focusablesIn(root).find((el) => !el.classList.contains("modal-close")) ??
		root
	);
};

type DialogProps = {
	onClose: () => void;
	labelledBy: () => string | undefined;
	class: JSX.ClassValue;
	initialFocus?: ModalInitialFocus;
	rest: JSX.DialogHtmlAttributes<HTMLDialogElement>;
	children: JSX.Element;
};

type OpenModal = { root: HTMLElement; opener: HTMLElement | null };

/** Open modals in the order they opened; the last one owns Escape and the Tab trap. Client only. */
const openModals: OpenModal[] = [];

/**
 * Removes a modal and returns the element to focus, if any. A modal closed from underneath
 * another leaves focus alone and hands its opener to the one above, whose own opener is
 * about to disappear with it.
 */
const leaveStack = (entry: OpenModal): HTMLElement | null => {
	const index = openModals.indexOf(entry);
	openModals.splice(index, 1);
	const above = openModals.at(index);
	if (!above) return entry.opener;
	if (entry.root.contains(above.opener)) above.opener = entry.opener;
	return null;
};

/** Mounted only while open, so its lifecycle is the modal's: trap on settle, restore on dispose. */
function ModalDialog(props: DialogProps) {
	let dialog_ref: HTMLDialogElement | undefined;

	const handleKeyDown = (e: KeyboardEvent) => {
		if (openModals.at(-1)?.root !== dialog_ref) return;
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

		const first = focusables.at(0);
		const last = focusables.at(-1);
		const active = document.activeElement;
		const outside = !(active instanceof Node) || !dialog_ref.contains(active);
		// Focus on the dialog itself is "before first": without this, Shift+Tab escapes the trap.
		const beforeFirst = outside || active === dialog_ref;

		if (e.shiftKey && (beforeFirst || active === first)) {
			e.preventDefault();
			last?.focus();
			return;
		}
		if (!e.shiftKey && (beforeFirst || active === last)) {
			e.preventDefault();
			first?.focus();
		}
	};

	onSettled(() => {
		const root = dialog_ref;
		if (!root) return;
		// `DialogHtmlAttributes` forbids a JSX tabindex on <dialog>; the trap still needs
		// the dialog programmatically focusable, so write the DOM property here.
		root.tabIndex = -1;
		const entry: OpenModal = {
			root,
			opener: document.activeElement instanceof HTMLElement ? document.activeElement : null,
		};
		openModals.push(entry);
		document.addEventListener("keydown", handleKeyDown);
		resolveInitial(root, props.initialFocus).focus();
		return () => {
			document.removeEventListener("keydown", handleKeyDown);
			const target = leaveStack(entry);
			if (target?.isConnected) target.focus();
		};
	});

	return (
		<dialog
			ref={(el) => (dialog_ref = el)}
			class={props.class}
			open
			aria-modal="true"
			aria-labelledby={props.labelledBy()}
			{...props.rest}
		>
			{props.children}
		</dialog>
	);
}

/**
 * A modal dialog. While open, Tab and Shift+Tab cycle inside it, focus lands on an
 * element with `autofocus`, else the first focusable that isn't the header ×, else the
 * dialog (see {@link ModalInitialFocus}), and focus returns to the opener on close.
 * Escape and (unless `dismissOnScrim` is false) a click on the scrim call `onClose`.
 * The dialog is labelled by its `ModalTitle`. With `placement="sheet"` it anchors to
 * the bottom edge of the viewport; with `placement="start"` / `"end"` it is a
 * full-height side sheet on the logical inline edges; with `placement="full"` it
 * covers the viewport edge to edge.
 */
export function Modal(props: ModalProps) {
	const rest = omit(props, "open", "onClose", "placement", "initialFocus", "dismissOnScrim", "class", "children");
	const [titleId, setTitleId] = createSignal<string>();
	const placement = () => props.placement ?? "center";

	const handleOverlayClick = (e: MouseEvent) => {
		if (props.dismissOnScrim === false) return;
		if (e.target === e.currentTarget) {
			props.onClose();
		}
	};

	const placementClass = () => {
		if (placement() === "sheet") return "modal-sheet";
		if (placement() === "full") return "modal-full";
		if (placement() === "start" || placement() === "end") return "modal-side";
		return "";
	};
	const classes = () => ["modal", placementClass(), props.class];
	const labelledBy = () => {
		const labelled = rest["aria-labelledby"];
		return labelled === false ? undefined : (labelled ?? titleId());
	};

	return (
		<Show when={props.open}>
			<Show when={!isServer}>
				<Portal>
					<ModalContext
						value={{
							onClose: () => {
								props.onClose();
							},
							setTitleId,
						}}
					>
						<div class="overlay" data-placement={placement()} onClick={handleOverlayClick} role="presentation">
							<ModalDialog
								onClose={() => {
									props.onClose();
								}}
								labelledBy={labelledBy}
								class={classes()}
								initialFocus={props.initialFocus}
								rest={rest}
							>
								{props.children}
							</ModalDialog>
						</div>
					</ModalContext>
				</Portal>
			</Show>
		</Show>
	);
}

export function ModalHeader(props: ModalHeaderProps) {
	const rest = omit(props, "class", "children");
	const ctx = useContext(ModalContext);

	return (
		<div class={["modal-header", props.class]} {...rest}>
			{props.children}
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
						<IconClose />
					</Button>
				)}
			</Show>
		</div>
	);
}

export function ModalTitle(props: ModalTitleProps) {
	const rest = omit(props, "class", "children", "id");
	const ctx = useContext(ModalContext);
	const fallbackId = createUniqueId();
	const id = () => (typeof props.id === "string" ? props.id : fallbackId);
	onSettled(() => {
		ctx?.setTitleId(id());
	});

	return (
		<h2 id={id()} class={["modal-title", props.class]} {...rest}>
			{props.children}
		</h2>
	);
}

export function ModalBody(props: ModalBodyProps) {
	const rest = omit(props, "class", "children");

	return (
		<div class={["modal-body", props.class]} {...rest}>
			{props.children}
		</div>
	);
}

export function ModalFooter(props: ModalFooterProps) {
	const rest = omit(props, "class", "children");

	return (
		<div class={["modal-footer", props.class]} {...rest}>
			{props.children}
		</div>
	);
}
