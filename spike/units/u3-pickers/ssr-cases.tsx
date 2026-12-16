/**
 * SSR smoke cases for the u3-pickers unit (`--entry
 * spike/units/u3-pickers/entry.tsx --cases spike/units/u3-pickers/ssr-cases.tsx`),
 * keyed by export name in the unit barrel. Copied verbatim from
 * test/ssr-cases.tsx; imports the unit barrel, not src/index. Merges back into
 * test/ssr-cases.tsx in task 1.3 (the cases already exist there unchanged).
 */
import type { JSX } from "@solidjs/web";
import { Calendar, Combobox } from "./entry";

const noop = () => undefined;

export const cases: Partial<Record<string, () => JSX.Element>> = {
	Calendar: () => <Calendar value="2026-12-18" today="2026-12-14" />,
	Combobox: () => <Combobox label="repo" options={[{ value: "a", label: "A" }]} value={null} onChange={noop} />,
};
