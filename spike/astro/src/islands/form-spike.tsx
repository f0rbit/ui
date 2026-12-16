import { Checkbox, Input, Textarea } from "@f0rbit/ui";

/** Extra field coverage for the packed build under Astro hydration. */
export default function FormSpike() {
	return (
		<form id="probe-form">
			<Input id="probe-input" name="probe" value="prefilled" aria-label="Probe input" />
			<Textarea id="probe-textarea" name="probe-text" value="prefilled text" aria-label="Probe textarea" />
			<Checkbox id="probe-checkbox" label="Probe checkbox" />
		</form>
	);
}
