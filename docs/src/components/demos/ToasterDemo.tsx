import { Toaster, toast, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ToasterDemo() {
	return (
		<DemoContainer title="Toaster">
			<div class="demo-section">
				<h4>Raise a toast</h4>
				<div class="cluster">
					<Button variant="secondary" onClick={() => toast({ tone: "success", title: "Saved", body: "Settings updated." })}>
						Success
					</Button>
					<Button variant="secondary" onClick={() => toast({ tone: "error", title: "Deploy failed", duration: 0 })}>
						Error (sticky)
					</Button>
					<Button
						variant="secondary"
						onClick={() =>
							toast({ tone: "info", title: "Run started", action: { label: "View", onClick: () => undefined } })
						}
					>
						With action
					</Button>
				</div>
				<Toaster />
			</div>
		</DemoContainer>
	);
}
