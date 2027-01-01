import { For, createEffect, createMemo, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ariaBool } from "./aria";

export type LineEntry<T> = { line: T; index: number };

type SelectableLinesProps<T> = {
	/** The rendered window */
	entries: readonly LineEntry<T>[];
	count: number;
	height: number;
	rowHeight: number;
	/** Scroll offset the window is rendered at */
	viewTop: number;
	following: boolean;
	selected: string | null;
	onSelect: (id: string | null) => void;
	/** Scrolls line `index` into view and commits the render, before it takes focus */
	reveal: (index: number) => void;
	viewport: () => HTMLDivElement | undefined;
	row: (entry: () => LineEntry<T>) => JSX.Element;
};

const buttonOf = (viewport: HTMLElement, id: string): HTMLElement | undefined =>
	[...viewport.querySelectorAll<HTMLElement>("li[data-log-id]")]
		.find((li) => li.dataset.logId === id)
		?.querySelector<HTMLElement>(".log-viewer-select") ?? undefined;

/** A click that ends a text selection is the reader copying, not choosing. */
const selectingText = (row: Node): boolean => {
	const selection = window.getSelection();
	if (!selection || selection.isCollapsed) return false;
	return row.contains(selection.anchorNode) || row.contains(selection.focusNode);
};

/**
 * LogViewer's lines as toggle buttons with one roving tab stop. Rows are keyed by line id, so
 * appending, trimming and filtering keep the node that holds focus or a text selection.
 */
export function SelectableLines<T extends { id: string }>(props: SelectableLinesProps<T>) {
	const [cursor, setCursor] = createSignal<string | null>(null);

	// The tab stop is always a line in view: tabbing to an overscan row would scroll the log.
	const tabStop = createMemo(() => {
		const first = Math.ceil(props.viewTop / props.rowHeight);
		const last = Math.floor((props.viewTop + props.height) / props.rowHeight) - 1;
		const visible = props.entries.filter((entry) => entry.index >= first && entry.index <= last);
		const pool = visible.length > 0 ? visible : props.entries;
		const held = [cursor(), props.selected].find((id) => pool.some((entry) => entry.line.id === id));
		return held ?? pool.at(props.following ? -1 : 0)?.line.id;
	});

	// A focused line can leave the window (scroll, follow, filter) or be moved, both of which
	// drop focus to <body>. The compute runs before the rows change, the apply after.
	createEffect(
		() => {
			const entries = props.entries;
			const active = typeof document === "undefined" ? null : document.activeElement;
			const held = active && props.viewport()?.contains(active);
			return { entries, id: held ? active.closest<HTMLElement>("li[data-log-id]")?.dataset.logId : undefined };
		},
		({ id }) => {
			const viewport = props.viewport();
			if (id === undefined || !viewport) return;
			const active = document.activeElement;
			if (active && active !== document.body && active.isConnected) return;
			(buttonOf(viewport, id) ?? viewport).focus({ preventScroll: true });
		},
	);

	const moveTo = (index: number) => {
		const target = Math.max(0, Math.min(index, props.count - 1));
		props.reveal(target);
		const viewport = props.viewport();
		const id = props.entries.find((entry) => entry.index === target)?.line.id;
		// WebKit shows no ring on a scripted focus from a defaultPrevented keydown unless asked.
		const options: FocusOptions & { focusVisible: boolean } = { preventScroll: true, focusVisible: true };
		if (viewport && id !== undefined) buttonOf(viewport, id)?.focus(options);
	};

	const toggle = (id: string) => {
		props.onSelect(props.selected === id ? null : id);
	};

	const handleKey = (event: KeyboardEvent, entry: LineEntry<T>) => {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const page = Math.max(1, Math.floor(props.height / props.rowHeight) - 1);
		const moves: Partial<Record<string, number>> = {
			ArrowUp: entry.index - 1,
			ArrowDown: entry.index + 1,
			Home: 0,
			End: props.count - 1,
			PageUp: entry.index - page,
			PageDown: entry.index + page,
		};
		const next = moves[event.key];
		if (next !== undefined) {
			event.preventDefault();
			moveTo(next);
			return;
		}
		if (event.key !== "Enter" && event.key !== " ") return;
		event.preventDefault();
		toggle(entry.line.id);
	};

	return (
		<For each={props.entries} keyed={(entry: LineEntry<T>) => entry.line.id}>
			{(entry) => (
				<li
					class="log-viewer-line"
					data-log-id={entry().line.id}
					aria-setsize={String(props.count)}
					aria-posinset={String(entry().index + 1)}
				>
					<div
						class="log-viewer-select"
						role="button"
						tabindex={tabStop() === entry().line.id ? 0 : -1}
						aria-pressed={ariaBool(props.selected === entry().line.id)}
						onFocus={() => {
							setCursor(entry().line.id);
						}}
						onClick={(event: MouseEvent & { currentTarget: HTMLElement }) => {
							if (!selectingText(event.currentTarget)) toggle(entry().line.id);
						}}
						onKeyDown={(event: KeyboardEvent) => {
							handleKey(event, entry());
						}}
					>
						{props.row(entry)}
					</div>
				</li>
			)}
		</For>
	);
}
