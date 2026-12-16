import { createSignal } from "solid-js";
import { AlertDialog, AlertDialogHost, Button, confirmDialog } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function AlertDialogDemo() {
	const [result, setResult] = createSignal("");
	const [deleteOpen, setDeleteOpen] = createSignal(false);

	return (
		<DemoContainer title="AlertDialog">
			<div class="demo-section" id="alert-dialog-demo">
				<h4>controlled alert dialog</h4>
				<div class="cluster">
					<Button variant="secondary" tone="error" onClick={() => setDeleteOpen(true)}>
						delete project
					</Button>
				</div>
				<p class="demo-hint">{result() || "idle"}</p>

				<AlertDialog
					open={deleteOpen()}
					title="Delete project?"
					description="The project and all its stored versions are removed permanently."
					confirmLabel="Delete"
					tone="destructive"
					onConfirm={() => {
						setResult("deleted");
						setDeleteOpen(false);
					}}
					onCancel={() => {
						setResult("cancelled");
						setDeleteOpen(false);
					}}
				/>
			</div>

			<div class="demo-section" id="alert-dialog-imperative-demo">
				<h4>imperative confirmDialog</h4>
				<div class="cluster">
					<Button
						variant="secondary"
						onClick={async () => {
							const confirmed = await confirmDialog({
								title: "Deploy to production?",
								description: "The rollout starts immediately after the confirm.",
							});
							setResult(confirmed ? "deployed" : "cancelled");
						}}
					>
						ask to deploy
					</Button>
					<Button
						variant="secondary"
						onClick={async () => {
							const confirmed = await confirmDialog({ title: "Queue a second dialog" });
							setResult(confirmed ? "confirmed" : "cancelled");
						}}
					>
						queue two dialogs
					</Button>
				</div>
				<AlertDialogHost />
			</div>
		</DemoContainer>
	);
}
