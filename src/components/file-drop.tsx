import { Show, createSignal, createUniqueId, splitProps, type JSX } from "solid-js";
import { slot } from "./slot";

export type FileRejection = {
	file: File;
	reason: "type" | "size" | "count";
};

export type FileDropProps = {
	onFiles: (accepted: File[], rejected: FileRejection[]) => void;
	/** Native input accept: comma-separated MIME types (with `*` wildcards) and extensions */
	accept?: string;
	multiple?: boolean;
	/** Files larger than this (bytes) are rejected with reason "size" */
	maxSize?: number;
	/** Files past this many accepted files are rejected with reason "count" */
	maxFiles?: number;
	disabled?: boolean;
	/** Label of the button and the input's accessible name. Default "Choose files" */
	buttonLabel?: string;
	/** Faint hint beside the button, e.g. "or drop .csv here · up to 10 MB" */
	hint?: JSX.Element;
	/** Replaces the hint while a file is dragged over the row. Default "release to import" */
	dropHint?: JSX.Element;
};

const acceptRules = (accept: string | undefined): string[] =>
	(accept ?? "")
		.split(",")
		.map((rule) => rule.trim().toLowerCase())
		.filter((rule) => rule.length > 0);

const matchesRule = (file: File, rule: string): boolean => {
	if (rule === "*/*") return true;
	if (rule.startsWith(".")) return file.name.toLowerCase().endsWith(rule);
	const [kind, subtype] = rule.split("/");
	const [fileKind, fileSubtype] = file.type.toLowerCase().split("/");
	return fileKind === kind && (subtype === "*" || fileSubtype === subtype);
};

const isFileDrag = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;

/**
 * Splits picked or dropped files into accepted and rejected. Priority: type, then
 * size, then count — the count cap applies only to files that would otherwise be
 * accepted, first-come-first-served.
 */
export const partitionFiles = (
	files: readonly File[],
	options: { accept?: string; maxSize?: number; maxFiles?: number },
): { accepted: File[]; rejected: FileRejection[] } => {
	const rules = acceptRules(options.accept);
	const accepted: File[] = [];
	const rejected: FileRejection[] = [];
	for (const file of files) {
		if (rules.length > 0 && !rules.some((rule) => matchesRule(file, rule))) {
			rejected.push({ file, reason: "type" });
			continue;
		}
		if (options.maxSize !== undefined && file.size > options.maxSize) {
			rejected.push({ file, reason: "size" });
			continue;
		}
		if (options.maxFiles !== undefined && accepted.length >= options.maxFiles) {
			rejected.push({ file, reason: "count" });
			continue;
		}
		accepted.push(file);
	}
	return { accepted, rejected };
};

/**
 * A compact inline row: a "Choose files" button and a faint hint. The row is boxed
 * only while a file is dragged over it (no window-wide reveal — all drag listeners
 * live on the label). The markup is a `<label>` wrapping a visually-hidden native
 * `<input type="file">`, so the picker and form participation come for free; the
 * input is the only focusable element and the ring shows on the button span.
 */
export function FileDrop(props: FileDropProps) {
	const [local] = splitProps(props, [
		"onFiles",
		"accept",
		"multiple",
		"maxSize",
		"maxFiles",
		"disabled",
		"buttonLabel",
		"hint",
		"dropHint",
	]);

	const baseId = createUniqueId();
	const inputId = `file-drop-input-${baseId}`;
	const hintId = `file-drop-hint-${baseId}`;

	const label = local.buttonLabel ?? "Choose files";
	const hintSlot = slot(() => local.hint);
	const dropHintSlot = slot(() => local.dropHint ?? "release to import");

	const [dragging, setDragging] = createSignal(false);
	let depth = 0;

	const dragEnter = (event: DragEvent) => {
		if (local.disabled || !isFileDrag(event)) return;
		event.preventDefault();
		depth += 1;
		setDragging(true);
	};

	const dragOver = (event: DragEvent) => {
		if (local.disabled || !isFileDrag(event)) return;
		event.preventDefault();
		setDragging(true);
	};

	const dragLeave = (event: DragEvent) => {
		if (!isFileDrag(event)) return;
		depth = Math.max(0, depth - 1);
		if (depth === 0) setDragging(false);
	};

	const drop = (event: DragEvent) => {
		if (local.disabled || !isFileDrag(event)) return;
		event.preventDefault();
		depth = 0;
		setDragging(false);
		const files = Array.from(event.dataTransfer?.files ?? []);
		const { accepted, rejected } = partitionFiles(files, {
			accept: local.accept,
			maxSize: local.maxSize,
			maxFiles: local.maxFiles,
		});
		local.onFiles(accepted, rejected);
	};

	let input_ref: HTMLInputElement | undefined;

	const choose = () => {
		if (!input_ref) return;
		const files = Array.from(input_ref.files ?? []);
		const { accepted, rejected } = partitionFiles(files, {
			accept: local.accept,
			maxSize: local.maxSize,
			maxFiles: local.maxFiles,
		});
		input_ref.value = "";
		local.onFiles(accepted, rejected);
	};

	return (
		<label
			class="file-drop"
			classList={{ "file-drop-disabled": local.disabled }}
			data-dragging={dragging() ? "" : undefined}
			onDragEnter={dragEnter}
			onDragOver={dragOver}
			onDragLeave={dragLeave}
			onDrop={drop}
		>
			<input
				ref={(el) => (input_ref = el)}
				type="file"
				id={inputId}
				class="file-drop-input"
				accept={local.accept}
				multiple={local.multiple}
				disabled={local.disabled}
				aria-label={label}
				aria-describedby={hintId}
				onChange={choose}
			/>
			<span class="btn btn-secondary file-drop-button" aria-hidden="true">
				{label}
			</span>
			<span class="file-drop-hint" id={hintId} aria-live="polite">
				<Show when={dragging()} fallback={hintSlot()}>
					{dropHintSlot()}
				</Show>
			</span>
		</label>
	);
}
