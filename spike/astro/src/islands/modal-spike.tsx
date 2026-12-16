import { createSignal } from "solid-js";
import { Button, Modal, ModalBody, ModalFooter, ModalHeader, ModalTitle, Popover } from "@f0rbit/ui";

/**
 * (a) A Modal that is open as soon as its island hydrates, with a Popover
 * inside it. Escape must close only the Popover first, then the Modal — the
 * Popover holds the keydown at its wrapper and stops propagation; the Modal's
 * document listener only sees the second Escape.
 */
export default function ModalSpike() {
	const [open, setOpen] = createSignal(true);
	return (
		<>
			<Button id="probe-modal-open" variant="secondary" onClick={() => setOpen(true)}>
				open modal
			</Button>
			<Modal open={open()} onClose={() => setOpen(false)}>
				<ModalHeader>
					<ModalTitle>Probe modal</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<Popover
						trigger={(p) => (
							<Button id="probe-popover-trigger" variant="secondary" {...p}>
								open popover
							</Button>
						)}
						label="Probe popover"
					>
						<p id="probe-popover-body">Popover body</p>
					</Popover>
				</ModalBody>
				<ModalFooter>
					<Button id="probe-modal-done" variant="primary" onClick={() => setOpen(false)}>
						Done
					</Button>
				</ModalFooter>
			</Modal>
		</>
	);
}
