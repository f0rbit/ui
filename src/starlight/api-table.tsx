/**
 * `@f0rbit/ui/starlight/api-table`. May break in minor releases until Starlight reaches 1.0.
 */
import type { ApiEntry } from "./api-types";

export type { ApiEntry, ApiKind } from "./api-types";

export default function ApiTable(props: { entries: readonly ApiEntry[] }) {
	return (
		<ul>
			{props.entries.map((entry) => (
				<li>{entry.name}</li>
			))}
		</ul>
	);
}
