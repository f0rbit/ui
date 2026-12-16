import { createSignal } from "solid-js";
import { AlertDialog, AlertDialogHost, Button, confirmDialog } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function AlertDialogDemo() {
	const [result, setResult] = createSignal("");
	const [deleteOpen, setDeleteOpen] = createSignal(false);
	const [retireOpen, setRetireOpen] = createSignal(false);
	// Deterministic failure fake: the first confirm after opening rejects; every
	// retry succeeds. The flag resets on the open button, so the demo replays. A plain
	// variable on purpose: AlertDialog calls onConfirm inside a memo compute, so a signal
	// read there is tracked and writing it re-runs the confirm.
	let fail_next = true;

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

			<div class="demo-section" id="alert-dialog-error-demo">
				<h4>confirm failure and retry</h4>
				<p class="demo-hint">
					A rejected onConfirm shows an inline error and keeps the dialog open; Confirm retries and Cancel
					still works.
				</p>
				<div class="cluster">
					<Button
						variant="secondary"
						tone="error"
						onClick={() => {
							fail_next = true;
							setRetireOpen(true);
						}}
					>
						retire worker
					</Button>
				</div>

				<AlertDialog
					open={retireOpen()}
					title="Retire worker?"
					description="The worker is drained and removed from the rollout."
					confirmLabel="Retire"
					tone="destructive"
					errorMessage={() => "Retire failed: the worker didn't drain in time. Try again."}
					onConfirm={() => {
						if (fail_next) {
							fail_next = false;
							return Promise.reject(new Error("drain timed out"));
						}
						return wait(250).then(() => {
							setRetireOpen(false);
						});
					}}
					onCancel={() => setRetireOpen(false)}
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

export default AlertDialogDemo;
