import { Show, createSignal, createUniqueId, omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ariaBool } from "./aria";
import type { AnchorAlign, AnchorSide } from "./anchor";
import { useAnchoredPanel, useDocumentListener, useElementListener } from "./overlay";

export type PopoverPlacement = "bottom-start" | "bottom-end" | "top-start" | "top-end";

/** Spread onto the trigger element, e.g. `trigger={(p) => <Button variant="secondary" {...p}>filters</Button>}`. */
export type PopoverTriggerProps = {
	ref: (el: HTMLElement) => void;
	onClick: (e: MouseEvent) => void;
	"aria-expanded": "true" | "false";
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
	const rest = omit(
		props,
		"trigger",
		"children",
		"label",
		"placement",
		"open",
		"onOpenChange",
		"focusOnOpen",
		"avoidCollisions",
		"class",
	);
	const panelId = `popover-${createUniqueId()}`;
	const [internalOpen, setInternalOpen] = createSignal(false);
	let container_ref: HTMLDivElement | undefined;
	// HTMLElement satisfies AnchorTarget; kept concrete for the focus-restore below.
	let trigger_ref: HTMLElement | undefined;
	let panel_ref: HTMLDivElement | undefined;

	const isOpen = () => props.open ?? internalOpen();

	const setOpen = (value: boolean) => {
		setInternalOpen(value);
		props.onOpenChange?.(value);
	};

	const close = (restore_focus: boolean) => {
		if (!isOpen()) return;
		setOpen(false);
		if (restore_focus) trigger_ref?.focus();
	};

	const handlePointerDown = (event: PointerEvent) => {
		if (!isOpen()) return;
		if (event.target instanceof Node && container_ref?.contains(event.target)) return;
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
	const handleContainerKeyDown = (event: KeyboardEvent) => {
		if (event.key !== "Escape" || !isOpen()) return;
		closeFromEscape();
		event.stopPropagation();
	};

	const handleDocumentKeyDown = (event: KeyboardEvent) => {
		if (event.key !== "Escape" || !isOpen()) return;
		if (event.target instanceof Node && container_ref?.contains(event.target)) return;
		closeFromEscape();
	};

	useDocumentListener("pointerdown", handlePointerDown);
	useDocumentListener("keydown", handleDocumentKeyDown);
	useElementListener(() => container_ref, "keydown", handleContainerKeyDown);

	useAnchoredPanel({
		open: isOpen,
		trigger: () => trigger_ref,
		panel: () => panel_ref,
		side: () => PLACEMENTS[props.placement ?? "bottom-start"].side,
		align: () => PLACEMENTS[props.placement ?? "bottom-start"].align,
		avoidCollisions: () => props.avoidCollisions ?? true,
		// Focus logic runs after the panel is anchored: a display:none panel can't take focus.
		onShown: (panel) => {
			if (props.focusOnOpen === false) return;
			const target = panel.querySelector<HTMLElement>(FOCUSABLE) ?? panel;
			target.focus();
		},
	});

	const triggerProps: PopoverTriggerProps = {
		ref: (el) => (trigger_ref = el),
		onClick: () => {
			setOpen(!isOpen());
		},
		get "aria-expanded"() {
			return ariaBool(isOpen());
		},
		"aria-controls": panelId,
		"aria-haspopup": "dialog",
	};

	// The `class` prop is a `ClassValue` in 2.0 (may be an array/object), so the 1.x template-literal
	// builder becomes the array form; entries merge in order.
	const classes = () => ["popover-panel", `popover-${props.placement ?? "bottom-start"}`, props.class];

	return (
		<div ref={(el) => (container_ref = el)} class="popover">
			{props.trigger(triggerProps)}
			<Show when={isOpen()}>
				<div
					ref={(el) => (panel_ref = el)}
					id={panelId}
					role="dialog"
					aria-label={props.label}
					tabindex={-1}
					class={classes()}
					{...rest}
				>
					{props.children}
				</div>
			</Show>
		</div>
	);
}
