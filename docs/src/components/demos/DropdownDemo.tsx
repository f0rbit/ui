import { createSignal } from "solid-js";
import { Dropdown, DropdownMenu, DropdownItem, DropdownDivider, Button, Kbd, IconCommand, IconCopy, IconFolder, IconMore, IconPencil, IconTrash, Modal, ModalBody } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function DropdownDemo() {
	const [selected, setSelected] = createSignal("none");
	const [modalOpen, setModalOpen] = createSignal(false);

	return (
		<DemoContainer title="Dropdown">
			<div class="demo-section">
				<h4>basic dropdown</h4>
				<div class="cluster">
					<Dropdown trigger={(p) => <Button variant="secondary" {...p}>open menu</Button>}>
						<DropdownMenu>
							<DropdownItem onClick={() => console.log("Edit clicked")}>edit</DropdownItem>
							<DropdownItem onClick={() => console.log("Duplicate clicked")}>duplicate</DropdownItem>
							<DropdownDivider />
							<DropdownItem onClick={() => console.log("Delete clicked")}>delete</DropdownItem>
						</DropdownMenu>
					</Dropdown>
				</div>
			</div>

			<div class="demo-section">
				<h4>with active item</h4>
				<p class="demo-hint">Selected: {selected()}</p>
				<div class="cluster">
					<Dropdown trigger={(p) => <Button variant="secondary" {...p}>select option</Button>}>
						<DropdownMenu>
							<DropdownItem active={selected() === "option 1"} onClick={() => setSelected("option 1")}>
								option 1
							</DropdownItem>
							<DropdownItem active={selected() === "option 2"} onClick={() => setSelected("option 2")}>
								option 2
							</DropdownItem>
							<DropdownItem active={selected() === "option 3"} onClick={() => setSelected("option 3")}>
								option 3
							</DropdownItem>
						</DropdownMenu>
					</Dropdown>
				</div>
			</div>

			<div class="demo-section">
				<h4>with icons</h4>
				<div class="cluster">
					<Dropdown trigger={(p) => <Button variant="secondary" {...p}>actions</Button>}>
						<DropdownMenu>
							<DropdownItem>
								<IconPencil size="1em" /> edit
							</DropdownItem>
							<DropdownItem>
								<IconCopy size="1em" /> copy
							</DropdownItem>
							<DropdownItem>
								<IconFolder size="1em" /> move
							</DropdownItem>
							<DropdownDivider />
							<DropdownItem>
								<IconTrash size="1em" /> delete
							</DropdownItem>
						</DropdownMenu>
					</Dropdown>
				</div>
			</div>

			<div class="demo-section">
				<div id="dropdown-shortcuts-demo">
					<h4>with shortcuts and align start</h4>
					<p class="demo-hint">Keyboard: Enter or ArrowDown opens and focuses the first enabled item.</p>
					<div class="cluster">
						<Dropdown trigger={(p) => <Button variant="secondary" {...p}>commands</Button>}>
							<DropdownMenu align="start">
								<DropdownItem
									shortcut={
										<Kbd>
											<IconCommand size="1em" label="Command" />N
										</Kbd>
									}
								>
									new file
								</DropdownItem>
								<DropdownItem
									shortcut={
										<Kbd>
											<IconCommand size="1em" label="Command" />S
										</Kbd>
									}
								>
									save
								</DropdownItem>
								<DropdownDivider />
								<DropdownItem disabled>delete workspace</DropdownItem>
							</DropdownMenu>
						</Dropdown>
					</div>
				</div>
			</div>

			<div class="demo-section">
				<div id="dropdown-flip-demo">
					<h4>ghost icon trigger, flips at the viewport edge</h4>
					<p class="demo-hint">
						A row's <IconMore size="1em" label="more" style={{ display: "inline-block", "vertical-align": "middle" }} /> menu: it opens in the top layer anchored to the trigger and flips to the top side when there is
						no room below.
					</p>
					<div class="cluster">
						<Dropdown trigger={(p) => (
							<Button variant="ghost" size="sm" icon label="row actions" {...p}>
								<IconMore />
							</Button>
						)}>
							<DropdownMenu>
								<DropdownItem onClick={() => console.log("Rename clicked")}>rename</DropdownItem>
								<DropdownItem onClick={() => console.log("Move clicked")}>move to…</DropdownItem>
								<DropdownItem onClick={() => console.log("Duplicate clicked")}>duplicate</DropdownItem>
							</DropdownMenu>
						</Dropdown>
					</div>
				</div>
			</div>

			<div class="demo-section">
				<div id="dropdown-modal-demo">
					<h4>inside a modal</h4>
					<p class="demo-hint">Escape closes the menu first; a second Escape closes the modal.</p>
					<div class="cluster">
						<Button variant="secondary" onClick={() => setModalOpen(true)}>open menu modal</Button>
					</div>
					<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
						<ModalBody>
							<Dropdown trigger={(p) => <Button variant="secondary" {...p}>modal actions</Button>}>
								<DropdownMenu>
									<DropdownItem onClick={() => setModalOpen(false)}>rename</DropdownItem>
									<DropdownItem onClick={() => setModalOpen(false)}>duplicate</DropdownItem>
								</DropdownMenu>
							</Dropdown>
						</ModalBody>
					</Modal>
				</div>
			</div>
		</DemoContainer>
	);
}
