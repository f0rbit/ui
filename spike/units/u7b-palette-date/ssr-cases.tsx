/**
 * SSR smoke cases for the U7b palette + date unit (`--entry
 * spike/units/u7b-palette-date/entry.tsx --cases
 * spike/units/u7b-palette-date/ssr-cases.tsx`), keyed by export name in the
 * unit's entry. Copied verbatim from test/ssr-cases.tsx; imports the unit
 * barrel, not src/index. Merges back into test/ssr-cases.tsx in task 1.3.
 */
import type { JSX } from "@solidjs/web";
import { CommandPalette, DatePicker } from "./entry";

const noop = () => undefined;

export const cases: Partial<Record<string, () => JSX.Element>> = {
	CommandPalette: () => (
		<CommandPalette
			open={false}
			onClose={noop}
			onRun={noop}
			order="ranked"
			rank={(query, command) => (command.label.toLowerCase().includes(query.toLowerCase()) ? query.length : null)}
			commands={[
				{ id: "search", label: "Search items…" },
				{ id: "refresh", label: "Refresh", group: "Feed" },
			]}
		/>
	),
	DatePicker: () => <DatePicker label="release date" value="2026-12-18" today="2026-12-14" />,
};
