import { For, Show, createMemo, createSignal, omit, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./button";
import { Chevron } from "./chevron";
import { IconCheck, IconCopy } from "./icon";
import type { ClipboardWriter } from "./code-block";
import { collapseContext, diffLines, parseUnifiedDiff, type DiffEntry, type DiffLine } from "./diff-model";

export { collapseContext, diffLines, parseUnifiedDiff };
export type { DiffEntry, DiffFold, DiffLine } from "./diff-model";

export type DiffViewProps = (
	| { patch: string; before?: never; after?: never }
	| { before: string; after: string; patch?: never }
) & {
	/** Accessible name of the diff (the sr-only table caption) */
	label: string;
	fileName?: string;
	mode?: "unified" | "split";
	/** Unchanged context lines kept around each change; longer runs collapse behind an expand button (default 3) */
	context?: number;
	/** Show the line-number columns (default true) */
	lineNumbers?: boolean;
	/** Show the header copy button (default true) */
	copy?: boolean;
	/** Clipboard writer; defaults to `navigator.clipboard.writeText`, resolved on click */
	clipboard?: ClipboardWriter;
	/** How long the button reads "copied", in ms (default 1500) */
	copiedDuration?: number;
} & JSX.HTMLAttributes<HTMLDivElement>;

type Fold = Extract<DiffEntry, { kind: "fold" }>;
/** A rendered row: a diff line, or a collapsed-run disclosure (which keeps its identity across toggles). */
type Row = DiffLine | Fold;

type SplitHalf = { left: DiffLine | null; right: DiffLine | null };
type SplitRow = { kind: "pair"; left: DiffLine | null; right: DiffLine | null } | Fold;

const isFold = (row: Row | SplitRow): row is Fold => row.kind === "fold";

const MARK: Record<DiffLine["kind"], string> = { context: " ", added: "+", removed: "−" };
const TONE: Record<DiffLine["kind"], "added" | "removed" | undefined> = {
	context: undefined,
	added: "added",
	removed: "removed",
};

const toneClass = (line: DiffLine): string | undefined => {
	const tone = TONE[line.kind];
	return tone ? `diff-line-${tone}` : undefined;
};

const markOf = (line: DiffLine): string => MARK[line.kind];

/** Colour and the +/− glyph are never the only signal (WCAG 1.4.1). */
const kindPrefix = (line: DiffLine): string =>
	line.kind === "added" ? "added: " : line.kind === "removed" ? "removed: " : "";

/** Copy text: the raw patch when one was given, otherwise the diff as a git-style body. */
const diffCopyText = (lines: readonly DiffLine[]): string =>
	lines
		.map((line) =>
			line.kind === "added" ? `+${line.text}` : line.kind === "removed" ? `-${line.text}` : ` ${line.text}`,
		)
		.join("\n");

const defaultClipboard: ClipboardWriter = (text) => navigator.clipboard.writeText(text);

/** Pair removed→added runs into side-by-side halves; unpaired lines get an empty half. */
const splitHalves = (lines: readonly DiffLine[]): SplitHalf[] => {
	const halves: SplitHalf[] = [];
	for (let index = 0; index < lines.length; ) {
		const line = lines[index];
		if (line.kind === "removed") {
			// A change region is every removed line then every added line: pair them by position.
			const removed: DiffLine[] = [];
			const added: DiffLine[] = [];
			let cursor = index;
			while (lines.at(cursor)?.kind === "removed") removed.push(lines[cursor++]);
			while (lines.at(cursor)?.kind === "added") added.push(lines[cursor++]);
			for (let pair = 0; pair < Math.max(removed.length, added.length); pair++) {
				halves.push({ left: removed.at(pair) ?? null, right: added.at(pair) ?? null });
			}
			index = cursor;
			continue;
		}
		if (line.kind === "added") {
			halves.push({ left: null, right: line });
			index += 1;
			continue;
		}
		halves.push({ left: line, right: line });
		index += 1;
	}
	return halves;
};

/** Fold rows split the pairing: the lines between two folds pair among themselves. */
const splitLayout = (rows: readonly Row[]): SplitRow[] => {
	const layout: SplitRow[] = [];
	let run: DiffLine[] = [];
	const flushRun = () => {
		const pairs: SplitRow[] = splitHalves(run).map((half) => ({ kind: "pair", ...half }));
		layout.push(...pairs);
		run = [];
	};
	for (const row of rows) {
		if (isFold(row)) {
			flushRun();
			layout.push(row);
		} else {
			run.push(row);
		}
	}
	flushRun();
	return layout;
};

/** A line's sr-only kind prefix span; context lines carry none. */
const PrefixSpan = (props: { line: DiffLine }) => (
	<Show when={kindPrefix(props.line)}>{(prefix) => <span class="sr-only">{prefix()}</span>}</Show>
);

// Without number columns, the mark cell carries the sr-only kind prefix.
const UnifiedRow = (props: { row: DiffLine; numbered: boolean }) => (
	<tr class={toneClass(props.row)}>
		<Show when={props.numbered}>
			<td class="diff-no">
				<PrefixSpan line={props.row} />
				{props.row.kind !== "added" ? String(props.row.oldNumber) : ""}
			</td>
			<td class="diff-no">{props.row.kind !== "removed" ? String(props.row.newNumber) : ""}</td>
		</Show>
		<td class="diff-mark">
			<Show when={!props.numbered}>
				<PrefixSpan line={props.row} />
			</Show>
			<span class="diff-mark-glyph" aria-hidden="true">
				{markOf(props.row)}
			</span>
		</td>
		<td class="diff-code">{props.row.text}</td>
	</tr>
);

const SplitLeftHalf = (props: { line: DiffLine; numbered: boolean }) => (
	<>
		<Show when={props.numbered}>
			<td class={["diff-no", toneClass(props.line)]}>
				<PrefixSpan line={props.line} />
				{props.line.kind !== "added" ? String(props.line.oldNumber) : ""}
			</td>
		</Show>
		<td class={["diff-mark", toneClass(props.line)]}>
			<Show when={!props.numbered}>
				<PrefixSpan line={props.line} />
			</Show>
			<span class="diff-mark-glyph" aria-hidden="true">
				{markOf(props.line)}
			</span>
		</td>
		<td class={["diff-code", toneClass(props.line)]}>{props.line.text}</td>
	</>
);

const SplitPairRow = (props: { half: SplitHalf; numbered: boolean }) => {
	const left = props.half.left;
	const right = props.half.right;
	return (
		<tr>
			<Show
				when={left}
				fallback={
					<>
						<Show when={props.numbered}>
							<td class="diff-no" />
						</Show>
						<td class="diff-mark" />
						<td class="diff-code" />
					</>
				}
			>
				{(shown) => <SplitLeftHalf line={shown()} numbered={props.numbered} />}
			</Show>
			<Show when={props.numbered}>
				<td class={["diff-no", "diff-side-start", right ? toneClass(right) : undefined]}>
					<Show when={right}>{(shown) => <SplitRightNumber line={shown()} />}</Show>
				</td>
			</Show>
			<td class={["diff-mark", { "diff-side-start": !props.numbered }, right ? toneClass(right) : undefined]}>
				<Show when={props.numbered ? null : right}>{(shown) => <PrefixSpan line={shown()} />}</Show>
				<span class="diff-mark-glyph" aria-hidden="true">
					{right ? markOf(right) : ""}
				</span>
			</td>
			<td class={["diff-code", right ? toneClass(right) : undefined]}>{right ? right.text : ""}</td>
		</tr>
	);
};

const SplitRightNumber = (props: { line: DiffLine }) => (
	<>
		<PrefixSpan line={props.line} />
		{props.line.kind !== "removed" ? String(props.line.newNumber) : ""}
	</>
);

type FoldRowProps = { fold: Fold; span: 2 | 4 | 6; isExpanded: () => boolean; onToggle: (start: number) => void };

const FoldRow = (props: FoldRowProps) => (
	<tr class="diff-line-fold">
		<td colspan={String(props.span)}>
			<button
				type="button"
				class="diff-fold-btn"
				aria-expanded={props.isExpanded() ? "true" : "false"}
				onClick={() => {
					props.onToggle(props.fold.start);
				}}
			>
				<Chevron facing="right" expanded={props.isExpanded()} />
				<span class="diff-fold-label">
					{props.isExpanded()
						? `Hide ${String(props.fold.count)} unchanged lines`
						: `Show ${String(props.fold.count)} unchanged lines`}
				</span>
			</button>
		</td>
	</tr>
);

export function DiffView(props: DiffViewProps) {
	const rest = omit(
		props,
		"patch",
		"before",
		"after",
		"label",
		"fileName",
		"mode",
		"context",
		"copy",
		"clipboard",
		"copiedDuration",
		"lineNumbers",
		"class",
	);
	const numbered = () => props.lineNumbers !== false;

	const lines = createMemo(() =>
		props.patch !== undefined ? parseUnifiedDiff(props.patch) : diffLines(props.before, props.after),
	);
	const context = createMemo(() => props.context ?? 3);

	const [expanded, setExpanded] = createSignal<ReadonlySet<number>>(new Set());
	const toggleFold = (start: number) => {
		setExpanded((prev) => {
			const next = new Set(prev);
			if (next.has(start)) next.delete(start);
			else next.add(start);
			return next;
		});
	};

	const entries = createMemo(() => collapseContext(lines(), context()));
	// An expanded fold keeps its marker row (stable object identity, so the disclosure button
	// never unmounts and focus is preserved) and the hidden lines follow it.
	const rows = createMemo<Row[]>(() =>
		entries().flatMap((entry) =>
			entry.kind === "fold" && expanded().has(entry.start)
				? [entry, ...lines().slice(entry.start, entry.start + entry.count)]
				: [entry],
		),
	);
	const layout = createMemo<SplitRow[]>(() => splitLayout(rows()));
	const counts = createMemo(() => {
		let added = 0;
		let removed = 0;
		for (const line of lines()) {
			if (line.kind === "added") added += 1;
			if (line.kind === "removed") removed += 1;
		}
		return { added, removed };
	});

	const [copied, setCopied] = createSignal(false);
	const [failed, setFailed] = createSignal(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	onSettled(() => {
		return () => {
			clearTimeout(timer);
		};
	});

	const flash = (setter: (v: boolean) => void) => {
		clearTimeout(timer);
		setCopied(false);
		setFailed(false);
		setter(true);
		timer = setTimeout(() => {
			setter(false);
		}, props.copiedDuration ?? 1500);
	};

	const onCopy = () => {
		const write = props.clipboard ?? defaultClipboard;
		write(props.patch ?? diffCopyText(lines())).then(
			() => {
				flash(setCopied);
			},
			() => {
				flash(setFailed);
			},
		);
	};

	const buttonText = () => {
		if (copied()) return "copied";
		if (failed()) return "copy failed";
		return "copy";
	};

	return (
		<div class={["diff-view diff-surface", props.class]} {...rest}>
			<div class="diff-view-header">
				<span class="diff-view-file">{props.fileName}</span>
				<div class="diff-view-meta">
					<span class="sr-only">{`${String(counts().added)} added, ${String(counts().removed)} removed`}</span>
					<span class="diff-view-stat diff-view-stat-added" aria-hidden="true">
						{`+${String(counts().added)}`}
					</span>
					<span class="diff-view-stat diff-view-stat-removed" aria-hidden="true">
						{`−${String(counts().removed)}`}
					</span>
					<Show when={props.copy !== false}>
						<Button variant="ghost" size="sm" class="diff-view-copy" onClick={onCopy}>
							<Show when={copied()} fallback={<IconCopy size={14} />}>
								<IconCheck size={14} />
							</Show>
							<span aria-live="polite">{buttonText()}</span>
						</Button>
					</Show>
				</div>
			</div>
			<div class="diff-view-scroll">
				<table
					class="diff-view-table"
					data-mode={props.mode ?? "unified"}
					data-line-numbers={numbered() ? undefined : "false"}
				>
					<caption class="sr-only">{props.label}</caption>
					<Show
						when={props.mode === "split"}
						fallback={
							<tbody>
								<For each={rows()}>
									{(row) =>
										isFold(row) ? (
											<FoldRow
												fold={row}
												span={numbered() ? 4 : 2}
												isExpanded={() => expanded().has(row.start)}
												onToggle={toggleFold}
											/>
										) : (
											<UnifiedRow row={row} numbered={numbered()} />
										)
									}
								</For>
							</tbody>
						}
					>
						<tbody>
							<For each={layout()}>
								{(row) =>
									isFold(row) ? (
										<FoldRow
											fold={row}
											span={numbered() ? 6 : 4}
											isExpanded={() => expanded().has(row.start)}
											onToggle={toggleFold}
										/>
									) : (
										<SplitPairRow half={row} numbered={numbered()} />
									)
								}
							</For>
						</tbody>
					</Show>
				</table>
			</div>
		</div>
	);
}
