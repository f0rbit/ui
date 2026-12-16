import { Section } from "@f0rbit/ui";

/** A Section whose body comes through the `slot()` path — SSR markup must
 * survive hydration without a key mismatch. */
export default function SectionSpike() {
	return (
		<Section id="probe-section" title="Slot section">
			<p id="probe-section-body">Section body from the slot</p>
		</Section>
	);
}
