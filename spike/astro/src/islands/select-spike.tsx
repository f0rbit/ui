import { Select } from "@f0rbit/ui";

/**
 * (d) A Select whose bound value is written by the SSR compiler (selected
 * attribute on the matching option) and must survive hydration unchanged.
 */
export default function SelectSpike() {
	return (
		<Select id="probe-select" aria-label="Probe select" value="two">
			<option value="one">One</option>
			<option value="two">Two</option>
			<option value="three">Three</option>
		</Select>
	);
}
