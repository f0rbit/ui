import { Show, createSignal, omit, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./button";
import { IconCheck, IconCopy } from "./icon";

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

const defaultClipboard: ClipboardWriter = (text) => navigator.clipboard.writeText(text);

export function CodeBlock(props: CodeBlockProps) {
	const rest = omit(props, "code", "language", "copy", "clipboard", "copiedDuration", "class");
	const [copied, setCopied] = createSignal(false);
	const [failed, setFailed] = createSignal(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	// The flash timer is only armed from click handlers; the settle hook owns its teardown.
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
		write(props.code).then(
			() => {
				flash(setCopied);
			},
			() => {
				flash(setFailed);
			},
		);
	};

	const showCopy = () => props.copy !== false;
	const buttonText = () => {
		if (copied()) return "copied";
		if (failed()) return "copy failed";
		return "copy";
	};

	return (
		<div class={["code-block", props.class]} {...rest}>
			<Show when={props.language !== undefined || showCopy()}>
				<div class="code-block-header">
					<span class="code-block-language">{props.language}</span>
					<Show when={showCopy()}>
						<Button variant="ghost" size="sm" class="code-block-copy" onClick={onCopy}>
							<Show when={copied()} fallback={<IconCopy size={14} />}>
								<IconCheck size={14} />
							</Show>
							<span aria-live="polite">{buttonText()}</span>
						</Button>
					</Show>
				</div>
			</Show>
			<pre class="code-block-pre" tabindex="0" aria-label={props.language ? `${props.language} code` : "code"}>
				<code>{props.code}</code>
			</pre>
		</div>
	);
}
