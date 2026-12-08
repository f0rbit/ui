import { Fieldset, Input, FormField } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function FieldsetDemo() {
	return (
		<DemoContainer title="Fieldset">
			<div class="demo-section">
				<Fieldset legend="Deploy target" description="2 active">
					<FormField label="Repository">
						<Input placeholder="owner/repo" />
					</FormField>
				</Fieldset>
			</div>

			<div class="demo-section">
				<Fieldset legend="Needs attention" highlighted>
					<span class="text-muted">The accent border marks the section to fix first.</span>
				</Fieldset>
			</div>
		</DemoContainer>
	);
}
