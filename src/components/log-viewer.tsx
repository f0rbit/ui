import { For, Show, createEffect, createMemo, createSignal, flush, omit, onSettled, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./button";
import { IconArrowDown } from "./icon";
import { SelectableLines } from "./log-viewer-selection";
import { slot } from "./slot";
import { maxScrollTop, scrollTopToReveal, virtualWindow, type VirtualWindow } from "./virtual-window";

export type LogLevel = "debug" | "info" | "warn" | "error";

export type LogLine = {
	id: string;
	text: string;
	level?: LogLevel;
	/** Preformatted by the consumer (AD4): no Date formatting, so server and client agree */
	time?: string;
	source?: string;
};

export type LogViewerProps = {
	lines: readonly LogLine[];
	/** Region name for the scroll viewport */
	label: string;
	/** Viewport height in px */
	height: number;
	/** Fixed line height in px; mirrored into --log-row-height (default 20) */
	rowHeight?: number;
	/** Controlled follow; passing it makes scroll/pill follow changes report-only */
	follow?: boolean;
	defaultFollow?: boolean;
	onFollowChange?: (following: boolean) => void;
	/** Case-insensitive substring wrapped in <mark> */
	highlight?: string;
	/** Line-number gutter (default true) */
	lineNumbers?: boolean;
	/** role="log" polite live region on the line list (default false: a firehose would spam SR) */
	announce?: boolean;
	empty?: JSX.Element;
	/**
	 * Id of the selected line, or null. Passing this or onSelectedChange (read at mount) makes
	 * lines selectable. A selected id that is not in `lines` is kept, with nothing marked.
	 */
	selected?: string | null;
	/** Called on click, Enter or Space; choosing the selected line clears it */
	onSelectedChange?: (id: string | null) => void;
} & JSX.HTMLAttributes<HTMLDivElement>;

const DEFAULT_ROW_HEIGHT = 20;

const px = (value: number): string => `${String(value)}px`;

/** Case-insensitive substring split into runs for <mark> highlighting. */
function highlightParts(text: string, query: string): Array<{ text: string; hit: boolean }> {
	if (query === "") return [{ text, hit: false }];
	const needle = query.toLowerCase();
	const hay = text.toLowerCase();
	const parts: Array<{ text: string; hit: boolean }> = [];
	let from = 0;
	let at = hay.indexOf(needle, from);
	while (at >= 0) {
		if (at > from) parts.push({ text: text.slice(from, at), hit: false });
		parts.push({ text: text.slice(at, at + needle.length), hit: true });
		from = at + needle.length;
		at = hay.indexOf(needle, from);
	}
	if (from < text.length) parts.push({ text: text.slice(from), hit: false });
	return parts;
}

function messageOf(text: string, query: string): JSX.Element {
	const parts = highlightParts(text, query);
	if (parts.length === 1 && !parts[0]?.hit) return parts[0]?.text ?? "";
	return <>{parts.map((part) => (part.hit ? <mark class="log-viewer-mark">{part.text}</mark> : part.text))}</>;
}

const lineClass = (level: LogLevel | undefined): string | undefined =>
	level ? `log-viewer-level log-viewer-level-${level}` : undefined;

function LineBody(props: { line: LogLine; index: number; lineNumbers: boolean; highlight: string }) {
	return (
		<>
			<Show when={props.lineNumbers}>
				<span class="log-viewer-no">{String(props.index + 1)}</span>
			</Show>
			<Show when={props.line.time !== undefined}>
				<span class="log-viewer-time">{props.line.time}</span>
			</Show>
			<Show when={props.line.level}>
				<span class={lineClass(props.line.level)}>{props.line.level}</span>
			</Show>
			<span class="log-viewer-msg">{messageOf(props.line.text, props.highlight)}</span>
		</>
	);
}

export function LogViewer(props: LogViewerProps) {
	const rest = omit(
		props,
		"lines",
		"label",
		"height",
		"rowHeight",
		"follow",
		"defaultFollow",
		"onFollowChange",
		"highlight",
		"lineNumbers",
		"announce",
		"empty",
		"selected",
		"onSelectedChange",
		"class",
	);

	const lines = createMemo(() => props.lines);
	const height = createMemo(() => props.height);
	const rowHeight = createMemo(() => props.rowHeight ?? DEFAULT_ROW_HEIGHT);
	const emptySlot = slot(() => props.empty);

	const [followSignal, setFollowing] = createSignal(props.defaultFollow ?? true);
	const [scrollTop, setScrollTop] = createSignal(0);
	// Line count when the tail was last released — the baseline for "N new lines". ∞ until the
	// first apply proves it (SSR has no effects, so an unfollowed first paint shows no pill).
	// A plain mirror, never a signal: the pill memo re-runs on the following()/lines() writes
	// that always accompany a baseline change, so an effect-side signal write would only add
	// a relay tear.
	let unfollow_length = Number.POSITIVE_INFINITY;

	const followValue = createMemo(() => (props.follow !== undefined ? props.follow : followSignal()));

	const setFollow = (following: boolean) => {
		if (props.follow === undefined) setFollowing(following);
		props.onFollowChange?.(following);
	};

	// Read once: the two modes render different markup.
	const selectable = untrack(() => props.selected !== undefined || props.onSelectedChange !== undefined);
	const [selectedSignal, setSelected] = createSignal<string | null>(null);
	const selectedId = (): string | null => (props.selected !== undefined ? props.selected : selectedSignal());
	// Set while a pointer is down on a selectable line: a tail that moved between press and release
	// would take the line from under the pointer, and the click with it.
	const [heldTop, setHeldTop] = createSignal<number | null>(null);

	// The offset the window renders at: the bottom while following (SSR-deterministic — the
	// server has no DOM scrollTop), the last actual offset otherwise.
	const viewTop = createMemo(
		() => heldTop() ?? (followValue() ? maxScrollTop(lines().length, rowHeight(), height()) : scrollTop()),
	);

	// Reference equality on the band: a scroll inside one window must not re-key every line
	// (Solid 2's createMemo takes no { equals } — return the previous object instead).
	let prev_win: VirtualWindow | null = null;
	const win = createMemo<VirtualWindow | null>(() => {
		const next = virtualWindow({
			scrollTop: viewTop(),
			height: height(),
			rowHeight: rowHeight(),
			count: lines().length,
		});
		const p = prev_win;
		if (
			p &&
			p.start === next.start &&
			p.end === next.end &&
			p.padTop === next.padTop &&
			p.padBottom === next.padBottom
		) {
			return p;
		}
		prev_win = next;
		return next;
	});

	const displayLines = createMemo(() => {
		const w = win();
		if (!w) return [];
		return lines()
			.slice(w.start, w.end)
			.map((line, offset) => ({ line, index: w.start + offset }));
	});

	const unseenCount = createMemo(() => Math.max(0, lines().length - unfollow_length));

	// Compute reads everything; the apply touches only the plain ref (nothing reachable from an
	// apply step may read a signal). Following-while-appending writes DOM scrollTop here — the
	// only other write is the jump-pill click.
	let viewport_ref: HTMLDivElement | undefined;
	createEffect(
		() => (followValue() && heldTop() === null ? maxScrollTop(lines().length, rowHeight(), height()) : null),
		(top) => {
			if (top !== null && viewport_ref) viewport_ref.scrollTop = top;
		},
	);

	// While following the baseline keeps up with the count; the run that leaves following (or a
	// mount that starts unfollowed) freezes it. The apply reads only its parameters.
	createEffect(
		() => ({ following: followValue(), count: lines().length }),
		(state, prev) => {
			if (state.following) {
				unfollow_length = state.count;
				return;
			}
			if (prev === undefined || prev.following) unfollow_length = state.count;
		},
	);

	onSettled(() => {
		const el = viewport_ref;
		if (el && el.scrollTop > 0) setScrollTop(el.scrollTop);
	});

	const onScroll = (event: { currentTarget: HTMLDivElement }) => {
		const el = event.currentTarget;
		const top = el.scrollTop;
		const bottom = maxScrollTop(lines().length, rowHeight(), height());
		setScrollTop(top);
		if (followValue()) {
			if (top < bottom) {
				unfollow_length = lines().length;
				setFollow(false);
			}
		} else if (top >= bottom && !(selectable && top === scrollTop())) {
			// A scroll event still queued from the tail's last write would undo a selection's release.
			setFollow(true);
		}
	};

	// Selecting holds the tail where it is, so new lines can't carry the chosen line away.
	const select = (id: string | null) => {
		if (id !== null && followValue()) {
			setScrollTop(viewTop());
			setFollow(false);
		}
		if (props.selected === undefined) setSelected(id);
		props.onSelectedChange?.(id);
	};

	const holdTail = (event: PointerEvent) => {
		if (!selectable || event.button !== 0 || !followValue()) return;
		if (!(event.target instanceof Element) || !event.target.closest(".log-viewer-select")) return;
		setHeldTop(viewTop());
		const ends = new AbortController();
		const release = () => {
			ends.abort();
			// After the click, which follows pointerup and has to find the tail still held.
			setTimeout(() => setHeldTop(null));
		};
		window.addEventListener("pointerup", release, { signal: ends.signal });
		window.addEventListener("pointercancel", release, { signal: ends.signal });
	};

	// The sanctioned handler-side DOM scrollTop write (moveFocus pattern): commit the follow
	// write first, then jump — the effect apply also lands during the flush.
	const jumpToLatest = () => {
		setFollow(true);
		flush();
		if (viewport_ref) viewport_ref.scrollTop = maxScrollTop(lines().length, rowHeight(), height());
	};

	// A keyboard move follows the scroll rules: leaving the last line releases the tail, so
	// appends can't pull the focused line away, and reaching it follows again.
	const reveal = (index: number) => {
		const count = lines().length;
		const top = scrollTopToReveal(index, {
			scrollTop: viewTop(),
			height: height(),
			rowHeight: rowHeight(),
			count,
		});
		const atTail = index === count - 1;
		if (atTail !== followValue()) setFollow(atTail);
		setScrollTop(top);
		flush();
		if (viewport_ref && !followValue()) viewport_ref.scrollTop = top;
	};

	const viewportStyle = (): JSX.CSSProperties => ({
		height: px(height()),
		"--log-row-height": px(rowHeight()),
	});

	const listStyle = (): JSX.CSSProperties => {
		const w = win();
		return { "padding-block": `${String(w?.padTop ?? 0)}px ${String(w?.padBottom ?? 0)}px` };
	};

	return (
		<div class={["log-viewer", props.class]} data-following={followValue() ? "" : undefined} {...rest}>
			<Show
				when={lines().length > 0}
				fallback={<div class="log-viewer-empty">{emptySlot.filled() ? emptySlot() : "No lines"}</div>}
			>
				<div
					class="log-viewer-viewport"
					ref={(el) => (viewport_ref = el)}
					role="region"
					aria-label={props.label}
					tabindex={selectable ? -1 : 0}
					style={viewportStyle()}
					onScroll={onScroll}
					onPointerDown={holdTail}
				>
					<ol class="log-viewer-lines" role={props.announce ? "log" : undefined} style={listStyle()}>
						{selectable ? (
							<SelectableLines
								entries={displayLines()}
								count={lines().length}
								height={height()}
								rowHeight={rowHeight()}
								viewTop={viewTop()}
								following={followValue()}
								selected={selectedId()}
								onSelect={select}
								reveal={reveal}
								viewport={() => viewport_ref}
								row={(entry) => (
									<LineBody
										line={entry().line}
										index={entry().index}
										lineNumbers={props.lineNumbers !== false}
										highlight={props.highlight ?? ""}
									/>
								)}
							/>
						) : (
							<For each={displayLines()}>
								{(entry) => (
									<li
										class="log-viewer-line"
										data-log-id={entry.line.id}
										aria-setsize={String(lines().length)}
										aria-posinset={String(entry.index + 1)}
									>
										<LineBody
											line={entry.line}
											index={entry.index}
											lineNumbers={props.lineNumbers !== false}
											highlight={props.highlight ?? ""}
										/>
									</li>
								)}
							</For>
						)}
					</ol>
				</div>
				<Show when={unseenCount() > 0 && !followValue()}>
					<Button variant="secondary" size="sm" class="log-viewer-pill" onClick={jumpToLatest}>
						<IconArrowDown size="0.75rem" />
						{`${String(unseenCount())} new lines`}
					</Button>
				</Show>
			</Show>
		</div>
	);
}
