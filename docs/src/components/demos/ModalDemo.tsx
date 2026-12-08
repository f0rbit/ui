import { createSignal } from "solid-js";
import { Modal, ModalHeader, ModalTitle, ModalBody, ModalFooter, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ModalDemo() {
	const [basicOpen, setBasicOpen] = createSignal(false);
	const [confirmOpen, setConfirmOpen] = createSignal(false);

	return (
		<DemoContainer title="Modal">
			<div class="demo-section">
				<h4>basic modal</h4>
				<div class="cluster">
					<Button variant="secondary" onClick={() => setBasicOpen(true)}>open basic modal</Button>
				</div>

				<Modal open={basicOpen()} onClose={() => setBasicOpen(false)}>
					<ModalHeader>
						<ModalTitle>basic modal</ModalTitle>
					</ModalHeader>
					<ModalBody>
						<p>This is a basic modal with a title, body content, and footer actions.</p>
						<p>Click the close button or press Escape to dismiss.</p>
					</ModalBody>
					<ModalFooter>
						<Button variant="secondary" onClick={() => setBasicOpen(false)}>
							cancel
						</Button>
						<Button variant="primary" onClick={() => setBasicOpen(false)}>confirm</Button>
					</ModalFooter>
				</Modal>
			</div>

			<div class="demo-section">
				<h4>confirmation modal</h4>
				<div class="cluster">
					<Button variant="secondary" tone="error" onClick={() => setConfirmOpen(true)}>
						delete item
					</Button>
				</div>

				<Modal open={confirmOpen()} onClose={() => setConfirmOpen(false)}>
					<ModalHeader>
						<ModalTitle>confirm deletion</ModalTitle>
					</ModalHeader>
					<ModalBody>
						<p>Are you sure you want to delete this item? This action cannot be undone.</p>
					</ModalBody>
					<ModalFooter>
						<Button variant="secondary" onClick={() => setConfirmOpen(false)}>
							cancel
						</Button>
						<Button variant="secondary" tone="error" onClick={() => setConfirmOpen(false)}>
							delete
						</Button>
					</ModalFooter>
				</Modal>
			</div>
		</DemoContainer>
	);
}
