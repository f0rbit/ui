import { createSignal } from "solid-js";
import { Dropdown, DropdownTrigger, DropdownMenu, DropdownItem, DropdownDivider, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function DropdownDemo() {
	const [selected, setSelected] = createSignal("none");

	return (
		<DemoContainer title="Dropdown">
			<div class="demo-section">
				<h4>basic dropdown</h4>
				<div class="cluster">
					<Dropdown>
						<DropdownTrigger>
							<Button variant="secondary">open menu</Button>
						</DropdownTrigger>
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
					<Dropdown>
						<DropdownTrigger>
							<Button variant="secondary">select option</Button>
						</DropdownTrigger>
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
					<Dropdown>
						<DropdownTrigger>
							<Button variant="secondary">actions</Button>
						</DropdownTrigger>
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
		</DemoContainer>
	);
}
