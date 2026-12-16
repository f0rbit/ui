import { Button, Toaster, toast, toastPromise } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function ToasterDemo() {
	const deploy_success = () => {
		toastPromise(wait(600).then(() => "v1.4.2"), {
			loading: { title: "deploying devpad…" },
			success: (version: string) => ({ title: "deployed", body: `Release ${version} is live.` }),
			error: "couldn't deploy",
		});
	};

	const deploy_failure = () => {
		toastPromise(wait(600).then(() => Promise.reject(new Error("quota exceeded"))), {
			loading: { title: "deploying devpad…" },
			success: "deployed",
			error: { title: "couldn't deploy", body: "The project's deploy quota is exhausted." },
		});
	};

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
			</div>

			<div class="demo-section" id="toast-promise-demo">
				<h4>toastPromise</h4>
				<p class="demo-hint">
					One toast for the whole promise: a neutral loading state with a spinner, then the same toast swaps
					to the settled message and tone.
				</p>
				<div class="cluster">
					<Button variant="secondary" onClick={deploy_success}>
						deploy (settles)
					</Button>
					<Button variant="secondary" onClick={deploy_failure}>
						deploy (fails)
					</Button>
				</div>
			</div>
			<Toaster />
		</DemoContainer>
	);
}

export default ToasterDemo;
