import { createSignal } from "solid-js";
import { Dropdown, DropdownMenu, DropdownItem, DropdownDivider, Button, Kbd } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function DropdownDemo() {
	const [selected, setSelected] = createSignal("none");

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
								<span>📝</span> edit
							</DropdownItem>
							<DropdownItem>
								<span>📋</span> copy
							</DropdownItem>
							<DropdownItem>
								<span>📁</span> move
							</DropdownItem>
							<DropdownDivider />
							<DropdownItem>
								<span>🗑️</span> delete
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
								<DropdownItem shortcut={<Kbd>⌘N</Kbd>}>new file</DropdownItem>
								<DropdownItem shortcut={<Kbd>⌘S</Kbd>}>save</DropdownItem>
								<DropdownDivider />
								<DropdownItem disabled>delete workspace</DropdownItem>
							</DropdownMenu>
						</Dropdown>
					</div>
				</div>
			</div>
		</DemoContainer>
	);
}
