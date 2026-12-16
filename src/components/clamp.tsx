import { Show, createSignal, createUniqueId, omit, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ariaBool } from "./aria";

export type ClampProps = {
	lines?: number;
	showMoreText?: string;
	showLessText?: string;
} & JSX.HTMLAttributes<HTMLDivElement>;

/** Clamps its content to `lines`, re-measuring whenever the content box resizes. */
export function Clamp(props: ClampProps) {
	const rest = omit(props, "lines", "showMoreText", "showLessText", "class", "children");

	const lines = () => props.lines ?? 3;
	const showMoreText = () => props.showMoreText ?? "show more";
	const showLessText = () => props.showLessText ?? "show less";
	const contentId = `clamp-${createUniqueId()}`;

	const [expanded, setExpanded] = createSignal(false);
	const [overflows, setOverflows] = createSignal(false);

	let content_ref: HTMLDivElement | undefined;

	const checkOverflow = () => {
		if (!content_ref || expanded()) return;
		setOverflows(content_ref.scrollHeight > content_ref.clientHeight);
	};

	onSettled(() => {
		checkOverflow();
		if (!content_ref || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(checkOverflow);
		observer.observe(content_ref);
		return () => {
			observer.disconnect();
		};
	});

	const toggle = () => setExpanded((prev) => !prev);

	return (
		<div class={["clamp", props.class]} {...rest}>
			<div
				ref={(el) => (content_ref = el)}
				id={contentId}
				class={["clamp-content", { "clamp-clamped": !expanded() }]}
				style={`--clamp-lines: ${String(lines())}`}
			>
				{props.children}
			</div>
			<Show when={overflows() || expanded()}>
				<button
					type="button"
					class="clamp-toggle"
					aria-expanded={ariaBool(expanded())}
					aria-controls={contentId}
					onClick={toggle}
				>
					{expanded() ? showLessText() : showMoreText()}
				</button>
			</Show>
		</div>
	);
}
