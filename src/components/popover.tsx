import { type JSX, Show, createEffect, createSignal, createUniqueId, onCleanup, onMount, splitProps } from "solid-js";
import { isServer } from "solid-js/web";
import { anchorPanel, type AnchorAlign, type AnchorSide } from "./anchor";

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
	/**
	 * Move focus into the panel when it opens (default true). Set false for a panel that opens from a
	 * selection elsewhere (e.g. a canvas node's details): focus stays where it is, Escape and an
	 * outside click still close it, and Tab moves through the page as usual.
	 */
	focusOnOpen?: boolean;
	/**
	 * Flip to the other side and shift the panel when it would overflow the viewport (default true).
	 * Set false for exact preferred placement — the panel still escapes clipping via the top layer.
	 */
	avoidCollisions?: boolean;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "children">;

const PLACEMENTS: Record<PopoverPlacement, { side: AnchorSide; align: AnchorAlign }> = {
	"bottom-start": { side: "bottom", align: "start" },
	"bottom-end": { side: "bottom", align: "end" },
	"top-start": { side: "top", align: "start" },
	"top-end": { side: "top", align: "end" },
};

const FOCUSABLE =
	'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * An anchored, non-modal panel: click toggles, Escape or an outside click closes, focus moves into the
 * panel (unless `focusOnOpen={false}`). Focus is never trapped. The open panel renders in the top
 * layer, so no ancestor can clip it.
 */
export function Popover(props: PopoverProps) {
	const [local, rest] = splitProps(props, [
		"trigger",
		"children",
		"label",
		"placement",
		"open",
		"onOpenChange",
		"focusOnOpen",
		"avoidCollisions",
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

	// Escape returns focus to the trigger only from inside the panel: a panel opened without taking
	// focus must not pull it away from wherever the user is working.
	const closeFromEscape = () => {
		const active = document.activeElement;
		close(active !== null && (panel_ref?.contains(active) ?? false));
	};

	// Native listeners on the wrapper (not Solid's delegated onKeyDown, which runs at document):
	// stopPropagation must hold the event here so Modal's document listener never also sees it — and
	// a nested Dropdown inside the panel, which sits deeper in the DOM, still handles it first.
	const handleContainerKeyDown = (e: KeyboardEvent) => {
		if (e.key !== "Escape" || !isOpen()) return;
		closeFromEscape();
		e.stopPropagation();
	};

	const handleDocumentKeyDown = (e: KeyboardEvent) => {
		if (e.key !== "Escape" || !isOpen()) return;
		if (e.target instanceof Node && container_ref?.contains(e.target)) return;
		closeFromEscape();
	};

	onMount(() => {
		if (isServer) return;
		document.addEventListener("pointerdown", handlePointerDown);
		document.addEventListener("keydown", handleDocumentKeyDown);
		container_ref?.addEventListener("keydown", handleContainerKeyDown);
	});

	onCleanup(() => {
		if (isServer) return;
		document.removeEventListener("pointerdown", handlePointerDown);
		document.removeEventListener("keydown", handleDocumentKeyDown);
		container_ref?.removeEventListener("keydown", handleContainerKeyDown);
	});

	// Anchor first: a display:none panel can't take focus, so the panel must be shown and measured
	// before the focus logic below runs.
	createEffect(() => {
		if (isServer || !isOpen() || !panel_ref || !trigger_ref) return;
		const { side, align } = PLACEMENTS[local.placement ?? "bottom-start"];
		const stop = anchorPanel(trigger_ref, panel_ref, {
			side,
			align,
			avoidCollisions: local.avoidCollisions ?? true,
		});
		onCleanup(() => stop?.());
		if (local.focusOnOpen === false) return;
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
