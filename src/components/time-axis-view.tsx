import { For } from "solid-js";
import type { AxisTick } from "./time-axis";

/**
 * Internal decorative tick strip (aria-hidden) for Waterfall's header axis and
 * OverlapFinder's axis. Not exported from the barrel: it renders prepared
 * `AxisTick`s and owns no maths. Ticks position through the inline
 * `--time-axis-at` custom property; `edge` alignment keeps the first/last
 * labels inside the box, and a hidden tick keeps its mark while its label
 * turns transparent so the layout doesn't shift.
 */

export type TimeAxisProps = {
	ticks: readonly AxisTick[];
	/** Ticks whose mark stays but whose label hides (collision avoidance). */
	hide?: (tick: AxisTick) => boolean;
};

const percentStyle = (percent: number): string => `${String(Number(percent.toFixed(3)))}%`;

export function TimeAxis(props: TimeAxisProps) {
	return (
		<div class="time-axis" aria-hidden="true">
			<For each={props.ticks}>
				{(tick) => (
					<div
						class="time-axis-tick"
						data-edge={tick.edge ?? undefined}
						data-hidden={props.hide?.(tick) ? "" : undefined}
						style={`--time-axis-at: ${percentStyle(tick.percent)}`}
					>
						<span class="time-axis-mark" />
						<span class="time-axis-label">{tick.label}</span>
					</div>
				)}
			</For>
		</div>
	);
}
