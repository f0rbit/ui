import { CodeBlock } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function CodeBlockDemo() {
	return (
		<DemoContainer title="CodeBlock">
			<div class="demo-section">
				<CodeBlock language="bash" code="bun add @f0rbit/ui" />
			</div>

			<div class="demo-section">
				<h4>without copy</h4>
				<CodeBlock copy={false} code={"$ devpad pipelines runs start --package e2e-pkg\nrun_7f3a started"} />
			</div>
		</DemoContainer>
	);
}
