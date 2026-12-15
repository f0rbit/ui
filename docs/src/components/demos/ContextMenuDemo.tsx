import { createSignal } from "solid-js";
import { ContextMenu, DropdownMenu, DropdownItem, DropdownDivider, Button, Modal, ModalBody } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ContextMenuDemo() {
	const [modalOpen, setModalOpen] = createSignal(false);

	return (
		<DemoContainer title="ContextMenu">
			<div class="demo-section">
				<div id="context-menu-pointer-demo">
					<h4>right-click the card</h4>
					<p class="demo-hint">The menu opens at the pointer; Shift+F10 opens it at the focused element.</p>
					<ContextMenu
						menu={
							<DropdownMenu align="start">
								<DropdownItem onClick={() => console.log("Cut clicked")}>cut</DropdownItem>
								<DropdownItem onClick={() => console.log("Copy clicked")}>copy</DropdownItem>
								<DropdownDivider />
								<DropdownItem disabled>paste</DropdownItem>
							</DropdownMenu>
						}
					>
						<div
							style={{
								border: "1px solid var(--border)",
								"border-radius": "var(--radius)",
								padding: "var(--space-md)",
								"background": "var(--bg-alt)",
							}}
						>
							right-click this card
						</div>
					</ContextMenu>
				</div>
			</div>

			<div class="demo-section">
				<div id="context-menu-modal-demo">
					<h4>inside a modal</h4>
					<p class="demo-hint">Escape closes the menu first; a second Escape closes the modal.</p>
					<div class="cluster">
						<Button variant="secondary" onClick={() => setModalOpen(true)}>
							open region modal
						</Button>
					</div>
					<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
						<ModalBody>
							<ContextMenu
								menu={
									<DropdownMenu align="start">
										<DropdownItem onClick={() => setModalOpen(false)}>rename</DropdownItem>
										<DropdownItem onClick={() => setModalOpen(false)}>duplicate</DropdownItem>
									</DropdownMenu>
								}
							>
								<div
									style={{
										border: "1px solid var(--border)",
										"border-radius": "var(--radius)",
										padding: "var(--space-md)",
										"background": "var(--bg-alt)",
									}}
								>
									right-click this region
								</div>
							</ContextMenu>
						</ModalBody>
					</Modal>
				</div>
			</div>
		</DemoContainer>
	);
}
