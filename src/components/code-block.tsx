import { createSignal, type JSX, onCleanup, Show, splitProps } from "solid-js";
import { Button } from "./button";

export type ClipboardWriter = (text: string) => Promise<void>;

export type CodeBlockProps = {
	code: string;
	language?: string;
	/** Show the copy button (default true) */
	copy?: boolean;
	/** Clipboard writer; defaults to `navigator.clipboard.writeText`, resolved on click */
	clipboard?: ClipboardWriter;
	/** How long the button reads "copied", in ms (default 1500) */
	copiedDuration?: number;
} & JSX.HTMLAttributes<HTMLDivElement>;

const CopyIcon = () => (
	<svg
		width="14"
		height="14"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<rect x="9" y="9" width="13" height="13" rx="2" />
		<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
	</svg>
);

const CheckIcon = () => (
	<svg
		width="14"
		height="14"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path d="M20 6 9 17l-5-5" />
	</svg>
);

const defaultClipboard: ClipboardWriter = (text) => navigator.clipboard.writeText(text);

export function CodeBlock(props: CodeBlockProps) {
	const [local, rest] = splitProps(props, ["code", "language", "copy", "clipboard", "copiedDuration", "class"]);
	const [copied, setCopied] = createSignal(false);
	const [failed, setFailed] = createSignal(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	onCleanup(() => {
		clearTimeout(timer);
	});

	const flash = (setter: (v: boolean) => void) => {
		clearTimeout(timer);
		setCopied(false);
		setFailed(false);
		setter(true);
		timer = setTimeout(() => {
			setter(false);
		}, local.copiedDuration ?? 1500);
	};

	const onCopy = () => {
		const write = local.clipboard ?? defaultClipboard;
		write(local.code).then(
			() => {
				flash(setCopied);
			},
			() => {
				flash(setFailed);
			},
		);
	};

	const showCopy = () => local.copy !== false;
	const classes = () => (local.class ? `code-block ${local.class}` : "code-block");
	const buttonText = () => {
		if (copied()) return "copied";
		if (failed()) return "copy failed";
		return "copy";
	};

	return (
		<div class={classes()} {...rest}>
			<Show when={local.language !== undefined || showCopy()}>
				<div class="code-block-header">
					<span class="code-block-language">{local.language}</span>
					<Show when={showCopy()}>
						<Button variant="ghost" size="sm" class="code-block-copy" onClick={onCopy}>
							<Show when={copied()} fallback={<CopyIcon />}>
								<CheckIcon />
							</Show>
							<span aria-live="polite">{buttonText()}</span>
						</Button>
					</Show>
				</div>
			</Show>
			<pre class="code-block-pre" tabindex="0" aria-label={local.language ? `${local.language} code` : "code"}>
				<code>{local.code}</code>
			</pre>
		</div>
	);
}
