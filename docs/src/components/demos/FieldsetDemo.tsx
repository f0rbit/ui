import { Fieldset, Input, FormField } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function FieldsetDemo() {
	return (
		<DemoContainer title="Fieldset">
			<div class="demo-section">
				<Fieldset legend="deploy targets" count={2}>
					<FormField label="repository">
						<Input placeholder="owner/repo" />
					</FormField>
				</Fieldset>
			</div>

			<div class="demo-section">
				<Fieldset legend="notifications" description="optional">
					<FormField label="email">
						<Input placeholder="you@example.com" />
					</FormField>
				</Fieldset>
			</div>

			<div class="demo-section">
				<Fieldset legend="needs attention" highlighted>
					<span class="text-muted">The accent border marks the section to fix first.</span>
				</Fieldset>
			</div>
		</DemoContainer>
	);
}
