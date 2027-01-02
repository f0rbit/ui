import { omit, Show, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Svg } from "./icon";

export type StatDeltaTone = "success" | "error" | "warning" | "info" | "neutral";
export type StatDeltaDirection = "up" | "down" | "flat";

export type StatDelta = {
	/** The change, e.g. `"+12%"` or `"−3 vs last week"`. */
	value: JSX.Element;
	/** Colour of the delta (`--{tone}-fg`). Unset = faint text. Direction never implies a tone: up isn't always good. */
	tone?: StatDeltaTone;
	/** Prefixes an up, down or right arrow (hidden from screen readers — say the direction in `value` if it matters). */
	direction?: StatDeltaDirection;
};

type StatProps = {
	value: string | number;
	label: string;
	delta?: StatDelta;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "children">;

const arrows = { up: "arrow-up", down: "arrow-down", flat: "arrow-right" } as const;

export function Stat(props: StatProps): JSX.Element {
	const rest = omit(props, "value", "label", "delta", "class");
	// Read once: an inline `delta={{ value: <b>…</b> }}` is a getter that rebuilds its JSX per read.
	const delta = createMemo(() => props.delta);

	return (
		<div class={["stat", props.class]} {...rest}>
			<span class="stat-value">{props.value}</span>
			<span class="stat-label">{props.label}</span>
			<Show when={delta()}>
				{(d) => (
					<span class="stat-delta" data-tone={d().tone} data-direction={d().direction}>
						<Show when={d().direction}>
							{(direction) => (
								<span class="stat-delta-arrow" aria-hidden="true">
									<Svg name={arrows[direction()]} size="1em" />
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
