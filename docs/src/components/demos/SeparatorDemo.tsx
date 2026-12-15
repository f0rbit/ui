import { Button, Separator } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function SeparatorDemo() {
	return (
		<DemoContainer title="Separator">
			<div class="demo-section">
				<h4>default (horizontal)</h4>
				<Separator />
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
				<div class="cluster" style="align-items: stretch; height: 3rem">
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
				<Separator decorative={false} />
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
