import { Toaster, toast, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ToasterDemo() {
	return (
		<DemoContainer title="Toaster">
			<div class="demo-section">
				<h4>raise a toast</h4>
				<div class="cluster">
					<Button variant="secondary" onClick={() => toast({ tone: "success", title: "saved", body: "Settings updated." })}>
						success
					</Button>
					<Button variant="secondary" onClick={() => toast({ tone: "error", title: "deploy failed", duration: 0 })}>
						error (sticky)
					</Button>
					<Button
						variant="secondary"
						onClick={() =>
							toast({ tone: "info", title: "run started", action: { label: "view", onClick: () => undefined } })
						}
					>
						with action
					</Button>
				</div>
				<Toaster />
			</div>
		</DemoContainer>
	);
}
