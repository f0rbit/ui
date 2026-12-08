import { type JSX, Show, createEffect, createSignal, createUniqueId, onCleanup, onMount, splitProps } from "solid-js";
import { isServer } from "solid-js/web";

export type PopoverPlacement = "bottom-start" | "bottom-end" | "top-start" | "top-end";

/** Spread onto the trigger element, e.g. `trigger={(p) => <Button variant="secondary" {...p}>filters</Button>}`. */
export type PopoverTriggerProps = {
	ref: (el: HTMLElement) => void;
	onClick: (e: MouseEvent) => void;
	"aria-expanded": boolean;
	"aria-controls": string;
	"aria-haspopup": "dialog";
};

export type PopoverProps = {
	trigger: (props: PopoverTriggerProps) => JSX.Element;
	children: JSX.Element;
	/** Accessible name of the panel. */
	label: string;
	placement?: PopoverPlacement;
	/** Controlled open state; omit to let the popover manage itself. */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "children">;

const FOCUSABLE =
	'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** An anchored, non-modal panel: click toggles, Escape or an outside click closes, focus moves into the panel. */
export function Popover(props: PopoverProps) {
	const [local, rest] = splitProps(props, [
		"trigger",
		"children",
		"label",
		"placement",
		"open",
		"onOpenChange",
		"class",
	]);
	const panelId = `popover-${createUniqueId()}`;
	const [internalOpen, setInternalOpen] = createSignal(false);
	let container_ref: HTMLDivElement | undefined;
	let trigger_ref: HTMLElement | undefined;
	let panel_ref: HTMLDivElement | undefined;

	const isOpen = () => local.open ?? internalOpen();

	const setOpen = (value: boolean) => {
		setInternalOpen(value);
		local.onOpenChange?.(value);
	};

	const close = (restore_focus: boolean) => {
		if (!isOpen()) return;
		setOpen(false);
		if (restore_focus) trigger_ref?.focus();
	};

	const handlePointerDown = (e: PointerEvent) => {
		if (!isOpen()) return;
		if (e.target instanceof Node && container_ref?.contains(e.target)) return;
		close(false);
	};

	const handleKeyDown = (e: KeyboardEvent) => {
		if (e.key === "Escape" && isOpen()) close(true);
	};

	onMount(() => {
		if (isServer) return;
		document.addEventListener("pointerdown", handlePointerDown);
		document.addEventListener("keydown", handleKeyDown);
	});

	onCleanup(() => {
		if (isServer) return;
		document.removeEventListener("pointerdown", handlePointerDown);
		document.removeEventListener("keydown", handleKeyDown);
	});

	createEffect(() => {
		if (isServer || !isOpen() || !panel_ref) return;
		const target = panel_ref.querySelector<HTMLElement>(FOCUSABLE) ?? panel_ref;
		target.focus();
	});

	const triggerProps: PopoverTriggerProps = {
		ref: (el) => (trigger_ref = el),
		onClick: () => {
			setOpen(!isOpen());
		},
		get "aria-expanded"() {
			return isOpen();
		},
		"aria-controls": panelId,
		"aria-haspopup": "dialog",
	};

	const classes = () => `popover-panel popover-${local.placement ?? "bottom-start"} ${local.class ?? ""}`.trim();

	return (
		<div ref={(el) => (container_ref = el)} class="popover">
			{local.trigger(triggerProps)}
			<Show when={isOpen()}>
				<div
					ref={(el) => (panel_ref = el)}
					id={panelId}
					role="dialog"
					aria-label={local.label}
					tabIndex={-1}
					class={classes()}
					{...rest}
				>
					{local.children}
				</div>
			</Show>
		</div>
	);
}
