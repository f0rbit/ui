import { For, omit } from "solid-js";
import type { JSX } from "@solidjs/web";

export type SkeletonProps = {
	/** Text-line placeholders; the last line is shorter */
	lines?: number;
	/** Row-height block placeholders (e.g. list rows) */
	rows?: number;
	/** Width of a single bar (when neither lines nor rows is set), any CSS length */
	width?: string;
	/** Height of a single bar, any CSS length */
	height?: string;
	/** Accessible name announced while loading (default "Loading") */
	label?: string;
} & JSX.HTMLAttributes<HTMLDivElement>;

function range(n: number): number[] {
	return Array.from({ length: Math.max(0, Math.floor(n)) }, (_, i) => i);
}

export function Skeleton(props: SkeletonProps) {
	const rest = omit(props, "lines", "rows", "width", "height", "label");

	const bars = (): JSX.Element => {
		if (props.rows !== undefined) {
			return <For each={range(props.rows)}>{() => <span class="skeleton-bar skeleton-row" />}</For>;
		}
		if (props.lines !== undefined) {
			const count = Math.max(0, Math.floor(props.lines));
			return (
				<For each={range(count)}>
					{(i) => <span class={i === count - 1 && count > 1 ? "skeleton-bar skeleton-line-last" : "skeleton-bar"} />}
				</For>
			);
		}
		return <span class="skeleton-bar" style={{ width: props.width, height: props.height }} />;
	};

	return (
		<div
			class={["skeleton", props.class]}
			role="status"
			aria-busy="true"
			aria-label={props.label ?? "Loading"}
			style={props.style}
			{...rest}
		>
			{bars()}
		</div>
	);
}
