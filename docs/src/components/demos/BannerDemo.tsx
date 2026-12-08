import { Banner, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function BannerDemo() {
	return (
		<DemoContainer title="Banner">
			<div class="demo-section">
				<h4>tones</h4>
				<div class="stack">
					<Banner tone="info" title="staging is baking">10 min bake before the gate opens.</Banner>
					<Banner tone="success" title="deployed to production">vs_v1 is live at 100%.</Banner>
					<Banner
						tone="warning"
						title="ci never reported back"
						actions={<Button variant="primary" size="sm">open workflow</Button>}
					>
						Check the workflow run, then wait or cancel.
					</Banner>
					<Banner tone="error" title="dispatch failed" onDismiss={() => undefined}>
						GitHub returned 404 for deploy.yml.
					</Banner>
					<Banner tone="neutral" title="read-only">This environment mirrors production.</Banner>
				</div>
			</div>

			<div class="demo-section">
				<h4>compact</h4>
				<Banner tone="info" size="compact" title="2 runs waiting on you" />
			</div>
		</DemoContainer>
	);
}
