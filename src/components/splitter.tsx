import type { JSX } from "@solidjs/web";
import { createSignal, createUniqueId, untrack } from "solid-js";

export type SplitterOrientation = "horizontal" | "vertical";

export type SplitterProps = {
	/** First (resizable) pane content. */
	start: JSX.Element;
	/** Second pane content. */
	end: JSX.Element;
	/** Accessible name for the separator. */
	label: string;
	/** First pane percentage, controlled. Omit to use defaultValue. */
	value?: number;
	onChange?: (value: number) => void;
	defaultValue?: number;
	orientation?: SplitterOrientation;
	min?: number;
	max?: number;
	/** Measure hook for the container rect; tests inject a fake. */
	measure?: (element: HTMLElement) => DOMRect;
};

/** Fixed gutter thickness, outside the split percentage. */
const GUTTER = 6;
const STEP = 2;
const STEP_LARGE = 10;

export const clampSplit = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

/** Pointer position → first-pane percentage over the container rect minus the gutter. */
export const splitFromPointer = (
	rect: DOMRect,
	point: { x: number; y: number },
	orientation: SplitterOrientation,
): number => {
	const usable = orientation === "horizontal" ? rect.width - GUTTER : rect.height - GUTTER;
	if (usable <= 0) return 0;
	const along = orientation === "horizontal" ? point.x - rect.left : point.y - rect.top;
	return (along / usable) * 100;
};

const keyStep = (event: KeyboardEvent) => (event.shiftKey ? STEP_LARGE : STEP);

export function Splitter(props: SplitterProps) {
	const orientation = () => props.orientation ?? "horizontal";
	const vertical = () => orientation() === "vertical";
	const min = () => props.min ?? 0;
	const max = () => props.max ?? 100;
	const measure = props.measure ?? ((element: HTMLElement) => element.getBoundingClientRect());

	const [uncontrolled, setUncontrolled] = createSignal(untrack(() => props.defaultValue) ?? 50);
	const [dragging, setDragging] = createSignal(false);
	const [restore, setRestore] = createSignal<number | null>(null);

	const current = () => clampSplit(props.value ?? uncontrolled(), min(), max());

	const commit = (next: number) => {
		const clamped = clampSplit(next, min(), max());
		if (props.value === undefined) setUncontrolled(clamped);
		props.onChange?.(clamped);
	};

	const toggleCollapse = () => {
		if (current() <= min()) {
			const previous = restore();
			if (previous !== null) {
				setRestore(null);
				commit(previous);
			}
		} else {
			setRestore(current());
			commit(min());
		}
	};

	const moveTo = (client_x: number, client_y: number) => {
		const root = root_ref;
		if (!root) return;
		commit(splitFromPointer(measure(root), { x: client_x, y: client_y }, orientation()));
	};

	const onKeyDown = (event: KeyboardEvent) => {
		const move = (target: number) => {
			event.preventDefault();
			commit(target);
		};
		const key = event.key;
		if (key === "Home") {
			move(min());
			return;
		}
		if (key === "End") {
			move(max());
			return;
		}
		if (key === "Enter") {
			toggleCollapse(); // no default Enter action on a div, so no preventDefault
			return;
		}
		if (orientation() === "horizontal") {
			if (key === "ArrowLeft") {
				move(current() - keyStep(event));
				return;
			}
			if (key === "ArrowRight") {
				move(current() + keyStep(event));
				return;
			}
		} else {
			if (key === "ArrowUp") {
				move(current() - keyStep(event));
				return;
			}
			if (key === "ArrowDown") {
				move(current() + keyStep(event));
				return;
			}
		}
	};

	const onPointerDown = (event: PointerEvent & { currentTarget: HTMLElement }) => {
		event.currentTarget.setPointerCapture(event.pointerId);
		setDragging(true);
		moveTo(event.clientX, event.clientY);
	};

	const onPointerMove = (event: PointerEvent & { currentTarget: HTMLElement }) => {
		if (dragging()) moveTo(event.clientX, event.clientY);
	};

	const endDrag = (event: PointerEvent & { currentTarget: HTMLElement }) => {
		if (!dragging()) return;
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}
		setDragging(false);
	};

	let root_ref: HTMLDivElement | undefined;
	const startId = `splitter-${createUniqueId()}-start`;

	return (
		<div
			ref={(el) => (root_ref = el)}
			class={["splitter", { "splitter-vertical": vertical() }]}
			style={{ "--split": String(current()) }}
		>
			<div id={startId} class="splitter-pane">
				{props.start}
			</div>
			<div
				class="splitter-gutter"
				role="separator"
				// The divider's own geometry: a vertical bar between side-by-side panes.
				aria-orientation={vertical() ? "horizontal" : "vertical"}
				aria-label={props.label}
				aria-valuenow={Math.round(current())}
				aria-valuemin={min()}
				aria-valuemax={max()}
				aria-controls={startId}
				tabindex={0}
				data-dragging={dragging() ? "true" : undefined}
				onKeyDown={onKeyDown}
				onPointerDown={onPointerDown}
				onPointerMove={onPointerMove}
				onPointerUp={endDrag}
				onPointerCancel={endDrag}
			/>
			<div class="splitter-pane">{props.end}</div>
		</div>
	);
}
