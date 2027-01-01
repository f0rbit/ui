import { Show, createMemo, createSignal, omit, onSettled, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./button";
import { Tree } from "./tree";
import { IconCheck, IconCopy, IconLink } from "./icon";
import type { ClipboardWriter } from "./code-block";
import { idsToDepth, jsonToNodes, type JsonNodeData, type JsonTreeNode, type JsonValue } from "./json-tree-model";

export type { JsonValue } from "./json-tree-model";

export type JsonTreeProps = {
	value: JsonValue;
	/** Accessible name of the tree root. */
	label: string;
	/** How many levels below the root start expanded (default 1: the root only, so its
	   children are visible and collapsed). */
	defaultExpandDepth?: number;
	/** Controlled expansion; ids are RFC 6901 pointers ("/stages/0/name"). */
	expanded?: string[];
	onExpandedChange?: (ids: string[]) => void;
	/** Arrays/objects longer than this group into "[0 … 99]" range rows (default 100). */
	chunkSize?: number;
	/** Per-row "copy value" / "copy path" actions (default true). */
	copy?: boolean;
	/** Clipboard writer; defaults to `navigator.clipboard.writeText`, resolved on click. */
	clipboard?: ClipboardWriter;
	/** The root row's key text and name prefix (default "root"). */
	rootName?: string;
	/** Wrap long keys and strings instead of cutting them off (default false). */
	wrap?: boolean;
} & JSX.HTMLAttributes<HTMLDivElement>;

const defaultClipboard: ClipboardWriter = (text) => navigator.clipboard.writeText(text);

const primitiveText = (data: JsonNodeData): string => {
	const value = data.value;
	if (value === null) return "null";
	if (typeof value === "string") return JSON.stringify(value);
	if (typeof value === "number" || typeof value === "boolean") return String(value);
	// Unreachable for primitive rows, but stringify rather than String() a container.
	return JSON.stringify(value);
};

/** The row's data by RFC 6901 pointer id ("" is the root, never falsy-tested). */
const findData = (nodes: JsonTreeNode[], id: string): JsonNodeData | undefined => {
	const stack = [...nodes];
	while (stack.length > 0) {
		const node = stack.pop();
		if (node === undefined) return undefined;
		if (node.id === id) return node.data;
		stack.push(...(node.children ?? []));
	}
	return undefined;
};

const renderNode = (node: JsonTreeNode): JSX.Element => {
	const data = node.data;
	if (data === undefined) return <span class="json-tree-key">{node.label}</span>;
	if (data.kind === "range") {
		return <span class="json-tree-key json-tree-range">{`[${data.key}]`}</span>;
	}
	return (
		<>
			<span class="json-tree-key">
				{data.key}
				<span class="json-tree-key-colon">:</span>
			</span>
			<Show
				when={data.preview !== undefined}
				fallback={<span class={["json-tree-value", `json-tree-${data.kind}`]}>{primitiveText(data)}</span>}
			>
				<span class="json-tree-preview" aria-hidden="true">
					{data.preview}
				</span>
			</Show>
		</>
	);
};

export function JsonTree(props: JsonTreeProps) {
	const rest = omit(
		props,
		"value",
		"label",
		"defaultExpandDepth",
		"expanded",
		"onExpandedChange",
		"chunkSize",
		"copy",
		"clipboard",
		"rootName",
		"wrap",
		"class",
	);

	const nodes = createMemo(() => jsonToNodes(props.value, props.chunkSize, props.rootName));
	// The seed is read once by contract (like Tree's defaultExpanded): ids at depth
	// ≤ defaultExpandDepth - 1, so the default 1 expands the root only.
	const seedIds = untrack(() => idsToDepth(nodes(), (props.defaultExpandDepth ?? 1) - 1));

	const [copied, setCopied] = createSignal<{ id: string; kind: "value" | "path" }>();
	let flash_timer: ReturnType<typeof setTimeout> | undefined;
	onSettled(() => {
		return () => {
			clearTimeout(flash_timer);
		};
	});

	const writeClipboard = (id: string, kind: "value" | "path", text: string) => {
		const write = props.clipboard ?? defaultClipboard;
		write(text).then(
			() => {
				clearTimeout(flash_timer);
				setCopied({ id, kind });
				flash_timer = setTimeout(() => {
					setCopied(undefined);
				}, 1500);
			},
			() => {
				clearTimeout(flash_timer);
				setCopied(undefined);
			},
		);
	};

	const renderActions = (node: JsonTreeNode): JSX.Element => {
		const data = node.data;
		if (data === undefined || data.kind === "range") return null;
		const kind = (name: "value" | "path") => copied()?.id === node.id && copied()?.kind === name;
		return (
			<>
				<Button
					variant="ghost"
					icon
					size="sm"
					label="Copy value"
					tabindex={-1}
					class="json-tree-copy"
					onClick={() => {
						writeClipboard(node.id, "value", JSON.stringify(data.value));
					}}
				>
					<Show when={kind("value")} fallback={<IconCopy size={14} />}>
						<IconCheck size={14} class="json-tree-copied" />
					</Show>
				</Button>
				<Button
					variant="ghost"
					icon
					size="sm"
					label="Copy path"
					tabindex={-1}
					class="json-tree-copy"
					onClick={() => {
						writeClipboard(node.id, "path", node.id);
					}}
				>
					<Show when={kind("path")} fallback={<IconLink size={14} />}>
						<IconCheck size={14} class="json-tree-copied" />
					</Show>
				</Button>
			</>
		);
	};

	/** Keyboard copy on a focused row: `c` copies the value, Shift+C the path (the row's
	   RFC 6901 pointer). Tree calls this only when the event target is the row itself, so
	   keys from the copy buttons and other controls stay theirs. */
	const onRowKey = (id: string, e: KeyboardEvent): boolean => {
		if (props.copy === false) return false;
		const data = findData(nodes(), id);
		if (data === undefined || data.kind === "range") return false;
		if (e.key === "c" && !e.shiftKey) {
			e.preventDefault();
			writeClipboard(id, "value", JSON.stringify(data.value));
			return true;
		}
		if (e.key === "C" && e.shiftKey) {
			e.preventDefault();
			writeClipboard(id, "path", id);
			return true;
		}
		return false;
	};

	return (
		<Tree
			{...rest}
			class={["json-tree", props.class]}
			data-wrap={props.wrap ? "" : undefined}
			nodes={nodes()}
			label={props.label}
			itemLabel={(node) => node.data?.a11yLabel ?? node.label}
			defaultExpanded={seedIds}
			expanded={props.expanded}
			onExpandedChange={props.onExpandedChange}
			renderNode={renderNode}
			renderActions={props.copy === false ? undefined : renderActions}
			onRowKey={onRowKey}
		/>
	);
}
