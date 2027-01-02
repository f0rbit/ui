import { For, Show, createMemo, createSignal, createUniqueId, omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { IconMore } from "./icon";
import {
	impactRows,
	impactSummary,
	type ImpactExpanded,
	type ImpactFoldRow,
	type ImpactMember,
	type ImpactMemberRow,
	type ImpactRow,
	type ImpactSummary,
} from "./impact-model";

export { impactRows, impactSummary };
export type {
	ImpactExpanded,
	ImpactFoldRow,
	ImpactGroup,
	ImpactMember,
	ImpactMemberRow,
	ImpactRow,
	ImpactSummary,
} from "./impact-model";

export type ImpactPreviewText = {
	/** sr-only line prefixes, read as "loses access: Kai Brennan" */
	removed: string;
	added: string;
	unchanged: string;
	/** The sr-only summary, e.g. "1 loses access, 9 gain access, 6 unchanged" */
	summary: (counts: ImpactSummary) => string;
	/** The added fold's text; `preview` is the first hidden names */
	foldAdded: (count: number, preview: string) => string;
	foldUnchanged: (count: number, preview: string) => string;
	expand: string;
	collapse: string;
};

export type ImpactPreviewProps = {
	/** Header left, and the accessible name of the region, e.g. "access · billing-api" */
	label: string;
	/** Always shown, listed first */
	removed: readonly ImpactMember[];
	/** The first `addedVisible` are shown; the rest fold */
	added: readonly ImpactMember[];
	/** Folded by default */
	unchanged: readonly ImpactMember[];
	/** Added people listed before the fold (default 4) */
	addedVisible?: number;
	/** The unchanged fold's text, e.g. "Platform team"; default: the first 3 names and an ellipsis */
	unchangedSummary?: string;
	text?: Partial<ImpactPreviewText>;
} & JSX.HTMLAttributes<HTMLElement>;

const withPreview = (head: string, preview: string): string => (preview === "" ? head : `${head} · ${preview}`);

const plural = (count: number, one: string, many: string): string => `${String(count)} ${count === 1 ? one : many}`;

const DEFAULT_IMPACT_TEXT: ImpactPreviewText = {
	removed: "loses access",
	added: "gains access",
	unchanged: "unchanged",
	summary: (counts) =>
		[
			counts.removed > 0 ? plural(counts.removed, "loses access", "lose access") : "",
			counts.added > 0 ? plural(counts.added, "gains access", "gain access") : "",
			counts.unchanged > 0 ? `${String(counts.unchanged)} unchanged` : "",
		]
			.filter(Boolean)
			.join(", "),
	foldAdded: (count, preview) => withPreview(`${String(count)} more gaining access`, preview),
	foldUnchanged: (count, preview) => withPreview(`${String(count)} unchanged`, preview),
	expand: "expand",
	collapse: "collapse",
};

const GLYPH: Record<ImpactMemberRow["kind"], string> = { removed: "−", added: "+", unchanged: "" };
const TONE: Record<ImpactMemberRow["kind"], string | undefined> = {
	removed: "diff-line-removed",
	added: "diff-line-added",
	unchanged: undefined,
};

const isFold = (row: ImpactRow): row is ImpactFoldRow => row.kind === "fold";

const MemberLine = (props: { row: ImpactMemberRow; text: () => ImpactPreviewText }) => (
	<li class={["impact-preview-line", TONE[props.row.kind]]}>
		<span class="impact-preview-gutter diff-mark-glyph" aria-hidden="true">
			{GLYPH[props.row.kind]}
		</span>
		<span class="impact-preview-text">
			<span class="sr-only">{`${props.text()[props.row.kind]}: `}</span>
			{props.row.member.name}
			<Show when={props.row.member.detail}>
				{(detail) => <span class="impact-preview-dim">{` · ${detail()}`}</span>}
			</Show>
		</span>
		<span class="impact-preview-role impact-preview-dim">{props.row.member.role}</span>
	</li>
);

const FoldLine = (props: {
	row: ImpactFoldRow;
	text: () => ImpactPreviewText;
	open: () => boolean;
	controls: string;
	onToggle: (group: ImpactFoldRow["group"]) => void;
}) => (
	<li class="impact-preview-fold diff-line-fold">
		<button
			type="button"
			class="impact-preview-fold-btn"
			aria-expanded={props.open() ? "true" : "false"}
			aria-controls={props.controls}
			onClick={() => {
				props.onToggle(props.row.group);
			}}
		>
			<span class="impact-preview-gutter" aria-hidden="true">
				{props.row.group === "added" ? <IconMore size="1em" /> : ""}
			</span>
			<span class="impact-preview-text">
				{props.row.group === "added"
					? props.text().foldAdded(props.row.count, props.row.preview)
					: props.text().foldUnchanged(props.row.count, props.row.preview)}
			</span>
			<span class="impact-preview-role">{props.open() ? props.text().collapse : props.text().expand}</span>
		</button>
	</li>
);

export function ImpactPreview(props: ImpactPreviewProps) {
	const rest = omit(
		props,
		"label",
		"removed",
		"added",
		"unchanged",
		"addedVisible",
		"unchangedSummary",
		"text",
		"class",
	);
	const listId = createUniqueId();
	const text = createMemo<ImpactPreviewText>(() => ({ ...DEFAULT_IMPACT_TEXT, ...props.text }));
	const input = () => ({
		removed: props.removed,
		added: props.added,
		unchanged: props.unchanged,
		addedVisible: props.addedVisible,
		unchangedSummary: props.unchangedSummary,
	});
	const [expanded, setExpanded] = createSignal<ImpactExpanded>({ added: false, unchanged: false });
	const toggle = (group: ImpactFoldRow["group"]) => {
		setExpanded((prev) => ({ ...prev, [group]: !prev[group] }));
	};

	// A fold keeps its object across toggles, so <For> never unmounts the button and focus stays on it.
	const folds = new Map<ImpactFoldRow["group"], ImpactFoldRow>();
	const stable = (row: ImpactRow): ImpactRow => {
		if (!isFold(row)) return row;
		const prev = folds.get(row.group);
		if (prev?.count === row.count && prev.preview === row.preview) return prev;
		folds.set(row.group, row);
		return row;
	};
	const rows = createMemo(() => impactRows(input(), expanded()).map(stable));
	const counts = createMemo(() => impactSummary(input()));

	return (
		<section class={["impact-preview diff-surface", props.class]} aria-label={props.label} {...rest}>
			<div class="impact-preview-header">
				<span class="impact-preview-label">{props.label}</span>
				<span class="sr-only">{text().summary(counts())}</span>
				<span class="impact-preview-stats" aria-hidden="true">
					<Show when={counts().removed > 0}>
						<span class="impact-preview-stat-removed">{`−${String(counts().removed)}`}</span>
					</Show>
					<Show when={counts().added > 0}>
						<span class="impact-preview-stat-added">{`+${String(counts().added)}`}</span>
					</Show>
					<Show when={counts().unchanged > 0}>
						<span>{`${String(counts().unchanged)} ${text().unchanged}`}</span>
					</Show>
				</span>
			</div>
			<ul class="impact-preview-lines" id={listId}>
				<For each={rows()}>
					{(row) =>
						isFold(row) ? (
							<FoldLine row={row} text={text} open={() => expanded()[row.group]} controls={listId} onToggle={toggle} />
						) : (
							<MemberLine row={row} text={text} />
						)
					}
				</For>
			</ul>
		</section>
	);
}
