import { type JSX, splitProps, createSignal, onMount, onCleanup, createUniqueId, Show } from "solid-js";

export type ClampProps = {
	lines?: number;
	showMoreText?: string;
	showLessText?: string;
} & JSX.HTMLAttributes<HTMLDivElement>;

/** Clamps its content to `lines`, re-measuring whenever the content box resizes. */
export function Clamp(props: ClampProps) {
	const [local, rest] = splitProps(props, ["lines", "showMoreText", "showLessText", "class", "children"]);

	const lines = () => local.lines ?? 3;
	const showMoreText = () => local.showMoreText ?? "show more";
	const showLessText = () => local.showLessText ?? "show less";
	const contentId = `clamp-${createUniqueId()}`;

	const [expanded, setExpanded] = createSignal(false);
	const [overflows, setOverflows] = createSignal(false);

	let content_ref: HTMLDivElement | undefined;

	const checkOverflow = () => {
		if (!content_ref || expanded()) return;
		setOverflows(content_ref.scrollHeight > content_ref.clientHeight);
	};

	onMount(() => {
		checkOverflow();
		if (!content_ref || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(checkOverflow);
		observer.observe(content_ref);
		onCleanup(() => {
			observer.disconnect();
		});
	});

	const toggle = () => setExpanded((prev) => !prev);

	const wrapperClasses = () => `clamp ${local.class ?? ""}`.trim();

	const contentClasses = () => (expanded() ? "clamp-content" : "clamp-content clamp-clamped");

	return (
		<div class={wrapperClasses()} {...rest}>
			<div
				ref={(el) => (content_ref = el)}
				id={contentId}
				class={contentClasses()}
				style={`--clamp-lines: ${String(lines())}`}
			>
				{local.children}
			</div>
			<Show when={overflows() || expanded()}>
				<button
					type="button"
					class="clamp-toggle"
					aria-expanded={expanded()}
					aria-controls={contentId}
					onClick={toggle}
				>
					{expanded() ? showLessText() : showMoreText()}
				</button>
			</Show>
		</div>
	);
}
