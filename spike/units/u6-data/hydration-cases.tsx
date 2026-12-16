/**
 * Hydration cases for the U6 data unit (`--entry spike/units/u6-data/entry.tsx
 * --cases spike/units/u6-data/hydration-cases.tsx`). The Section case that
 * carries DataTable in test/hydration-cases.tsx is Section's, so here the same
 * shape is rendered directly: the table beneath a `<Show>` slot, with JSX in
 * `empty`, so a slot read twice would break hydration. Merges back into
 * test/hydration-cases.tsx in task 1.3.
 */
import { Show, type JSX } from "@solidjs/web";
import { DataTable, MiniChart, Pagination } from "./entry";

const noop = () => undefined;

export const cases: Record<string, () => JSX.Element> = {
	DataTable: () => (
		<Show when={true}>
			<DataTable
				columns={[{ key: "name", header: <span>name</span> }]}
				rows={[{ name: "row" }]}
				rowKey={(row) => row.name}
				empty={<em>no rows</em>}
			/>
		</Show>
	),
	MiniChart: () => <MiniChart ariaLabel="requests" series={[{ id: "r", label: "requests", points: [] }]} empty={<b>none</b>} />,
};

/** Assertions on the parsed server markup and on the hydrated DOM. */
export const checks: Partial<Record<string, (root: Element, phase: "server" | "hydrated") => string[]>> = {
	DataTable: (root) => {
		const cell = [...root.querySelectorAll("td")].find((el) => el.textContent === "row");
		return cell ? [] : ["data-table cell lost on hydration"];
	},
	MiniChart: (root) => {
		const message = root.querySelector(".mini-chart-msg");
		return message?.textContent === "none" ? [] : ["mini-chart empty slot lost on hydration"];
	},
};
