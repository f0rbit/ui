import { type JSX, Show, createMemo, splitProps } from "solid-js";

export type StatDeltaTone = "success" | "error" | "warning" | "info" | "neutral";
export type StatDeltaDirection = "up" | "down" | "flat";

export type StatDelta = {
	/** The change, e.g. `"+12%"` or `"−3 vs last week"`. */
	value: JSX.Element;
	/** Colour of the delta (`--{tone}-fg`). Unset = faint text. Direction never implies a tone: up isn't always good. */
	tone?: StatDeltaTone;
	/** Prefixes a ↑ / ↓ / → glyph (hidden from screen readers — say the direction in `value` if it matters). */
	direction?: StatDeltaDirection;
};

type StatProps = {
	value: string | number;
	label: string;
	delta?: StatDelta;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "children">;

const arrows: Record<StatDeltaDirection, string> = { up: "↑", down: "↓", flat: "→" };

export function Stat(props: StatProps): JSX.Element {
	const [local, rest] = splitProps(props, ["value", "label", "delta", "class"]);
	// Read once: an inline `delta={{ value: <b>…</b> }}` is a getter that rebuilds its JSX per read.
	const delta = createMemo(() => local.delta);

	return (
		<div class={local.class ? `stat ${local.class}` : "stat"} {...rest}>
			<span class="stat-value">{local.value}</span>
			<span class="stat-label">{local.label}</span>
			<Show when={delta()}>
				{(d) => (
					<span class="stat-delta" data-tone={d().tone} data-direction={d().direction}>
						<Show when={d().direction}>
							{(direction) => (
								<span class="stat-delta-arrow" aria-hidden="true">
									{arrows[direction()]}
								</span>
							)}
						</Show>
						{d().value}
					</span>
				)}
			</Show>
		</div>
	);
}
export type { StatProps };
