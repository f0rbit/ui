import { Button, Separator } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function SeparatorDemo() {
	return (
		<DemoContainer title="Separator">
			<div class="demo-section">
				<h4>default (horizontal)</h4>
				<div class="stack stack-sm">
					<p style="margin: 0">The first part of the page.</p>
					<Separator />
					<p style="margin: 0">A new section continues after the rule.</p>
				</div>
			</div>

			<div class="demo-section">
				<h4>labelled (horizontal)</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<Button variant="secondary">Create account</Button>
					<Separator>or</Separator>
					<Button variant="secondary">Sign in</Button>
				</div>
			</div>

			<div class="demo-section">
				<h4>vertical</h4>
				<div class="cluster">
					<Button variant="secondary">Save</Button>
					<Separator orientation="vertical" />
					<Button variant="secondary">Cancel</Button>
					<Separator orientation="vertical" />
					<Button variant="secondary" tone="error">
						Delete
					</Button>
				</div>
			</div>

			<div class="demo-section">
				<h4>non-decorative (kept by screen readers)</h4>
				<div class="stack stack-sm">
					<p style="margin: 0">A region this rule divides.</p>
					<Separator decorative={false} />
					<p style="margin: 0">A second region after it.</p>
				</div>
			</div>

			<div class="demo-section">
				<h4>in context</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<p style="margin: 0">Draft saved</p>
					<Separator />
					<p style="margin: 0">Last edited 2 minutes ago</p>
				</div>
			</div>
		</DemoContainer>
	);
}

export default SeparatorDemo;
