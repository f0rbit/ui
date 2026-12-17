import { createSignal } from "solid-js";
import { Button, Input, Kbd, KeyValue, Modal, ModalBody, ModalFooter, ModalHeader, ModalTitle, NavItem, NavList } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ModalDemo() {
	const [basicOpen, setBasicOpen] = createSignal(false);
	const [confirmOpen, setConfirmOpen] = createSignal(false);
	const [sheetOpen, setSheetOpen] = createSignal(false);
	const [startOpen, setStartOpen] = createSignal(false);
	const [endOpen, setEndOpen] = createSignal(false);
	const [formOpen, setFormOpen] = createSignal(false);
	const [shortcutsOpen, setShortcutsOpen] = createSignal(false);
	const [fullOpen, setFullOpen] = createSignal(false);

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

			<div class="demo-section">
				<h4>bottom sheet</h4>
				<div class="cluster">
					<Button variant="secondary" onClick={() => setSheetOpen(true)}>open sheet</Button>
				</div>

				<Modal open={sheetOpen()} onClose={() => setSheetOpen(false)} placement="sheet">
					<ModalHeader>
						<ModalTitle>sources</ModalTitle>
					</ModalHeader>
					<ModalBody>
						<p>
							Sheet placement anchors the modal to the bottom edge of the viewport with
							rounded top corners. On wide screens it stays capped at 40rem and centred.
						</p>
					</ModalBody>
					<ModalFooter>
						<Button variant="secondary" onClick={() => setSheetOpen(false)}>
							close
						</Button>
					</ModalFooter>
				</Modal>
			</div>

			<div class="demo-section" id="modal-side-demo">
				<h4>side sheets</h4>
				<div class="cluster">
					<Button variant="secondary" onClick={() => setStartOpen(true)}>open start sheet</Button>
					<Button variant="secondary" onClick={() => setEndOpen(true)}>open end sheet</Button>
				</div>

				<Modal open={startOpen()} onClose={() => setStartOpen(false)} placement="start">
					<ModalHeader>
						<ModalTitle>filters</ModalTitle>
					</ModalHeader>
					<ModalBody>
						<p>
							placement="start" anchors a full-height side sheet to the inline-start edge
							(left in LTR), capped at 28rem. It slides in from the edge unless the user
							prefers reduced motion.
						</p>
					</ModalBody>
					<ModalFooter>
						<Button variant="secondary" onClick={() => setStartOpen(false)}>
							close
						</Button>
					</ModalFooter>
				</Modal>

				<Modal open={endOpen()} onClose={() => setEndOpen(false)} placement="end">
					<ModalHeader>
						<ModalTitle>activity log</ModalTitle>
					</ModalHeader>
					<ModalBody>
						<NavList label="events">
							<ul class="nav-items">
								{Array.from({ length: 12 }, (_, i) => (
									<NavItem value={`event-${String(i + 1)}`}>event {String(i + 1)}</NavItem>
								))}
							</ul>
						</NavList>
					</ModalBody>
					<ModalFooter>
						<Button variant="secondary" onClick={() => setEndOpen(false)}>
							close
						</Button>
					</ModalFooter>
				</Modal>
			</div>

			<div class="demo-section" id="modal-form-demo">
				<h4>form modal</h4>
				<div class="cluster">
					<Button variant="secondary" onClick={() => setFormOpen(true)}>open form modal</Button>
				</div>

				<Modal open={formOpen()} onClose={() => setFormOpen(false)}>
					<ModalHeader>
						<ModalTitle>subscribe</ModalTitle>
					</ModalHeader>
					<ModalBody>
						<label class="label" for="modal-form-url">
							feed url
						</label>
						<Input id="modal-form-url" autofocus placeholder="https://example.com/feed.xml" />
					</ModalBody>
					<ModalFooter>
						<Button variant="secondary" onClick={() => setFormOpen(false)}>
							cancel
						</Button>
						<Button variant="primary" onClick={() => setFormOpen(false)}>
							subscribe
						</Button>
					</ModalFooter>
				</Modal>
			</div>

			<div class="demo-section" id="modal-readonly-demo">
				<h4>read-only modal</h4>
				<div class="cluster">
					<Button variant="secondary" onClick={() => setShortcutsOpen(true)}>open shortcuts</Button>
				</div>

				<Modal open={shortcutsOpen()} onClose={() => setShortcutsOpen(false)}>
					<ModalHeader>
						<ModalTitle>keyboard shortcuts</ModalTitle>
					</ModalHeader>
					<ModalBody>
						<KeyValue
							items={[
								{ label: "next item", value: <Kbd>j</Kbd> },
								{ label: "previous item", value: <Kbd>k</Kbd> },
								{ label: "open", value: <Kbd>o</Kbd> },
							]}
						/>
					</ModalBody>
				</Modal>
			</div>

			<div class="demo-section" id="modal-full-demo">
				<h4>full placement</h4>
				<div class="cluster">
					<Button variant="secondary" onClick={() => setFullOpen(true)}>open full sheet</Button>
				</div>

				<Modal open={fullOpen()} onClose={() => setFullOpen(false)} placement="full">
					<ModalHeader>
						<ModalTitle>all sources</ModalTitle>
					</ModalHeader>
					<ModalBody>
						<NavList label="sources">
							<ul class="nav-items">
								{Array.from({ length: 40 }, (_, i) => (
									<NavItem value={`source-${String(i + 1)}`}>source {String(i + 1)}</NavItem>
								))}
							</ul>
						</NavList>
					</ModalBody>
				</Modal>
			</div>
		</DemoContainer>
	);
}

export default ModalDemo;
