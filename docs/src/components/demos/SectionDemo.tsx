import { Section, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function SectionDemo() {
	return (
		<DemoContainer title="Section">
			<div class="demo-section">
				<Section title="recent runs" description="The last 24 hours." actions={<Button variant="ghost" size="sm">view all</Button>}>
					<p class="text-muted">run_7f3a · deployed · 2m ago</p>
				</Section>
			</div>

			<div class="demo-section">
				<Section title="approvals" empty={<span class="text-muted">Nothing waiting on you.</span>}>
					{[]}
				</Section>
			</div>
		</DemoContainer>
	);
}

export default SectionDemo;
