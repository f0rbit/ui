import { For, type JSX, splitProps } from "solid-js";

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
	const [local, rest] = splitProps(props, ["lines", "rows", "width", "height", "label", "class", "style"]);

	const classes = () => (local.class ? `skeleton ${local.class}` : "skeleton");

	const bars = (): JSX.Element => {
		if (local.rows !== undefined) {
			return <For each={range(local.rows)}>{() => <span class="skeleton-bar skeleton-row" />}</For>;
		}
		if (local.lines !== undefined) {
			const count = Math.max(0, Math.floor(local.lines));
			return (
				<For each={range(count)}>
					{(i) => <span class={i === count - 1 && count > 1 ? "skeleton-bar skeleton-line-last" : "skeleton-bar"} />}
				</For>
			);
		}
		return <span class="skeleton-bar" style={{ width: local.width, height: local.height }} />;
	};

	return (
		<div
			class={classes()}
			role="status"
			aria-busy="true"
			aria-label={local.label ?? "Loading"}
			style={local.style}
			{...rest}
		>
			{bars()}
		</div>
	);
}
