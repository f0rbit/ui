import { createSignal } from "solid-js";
import { Button, Modal, ModalBody, ModalFooter, ModalHeader, ModalTitle, MultiSelect } from "@f0rbit/ui";
import type { MultiSelectOption } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const fruits: MultiSelectOption[] = [
	{ value: "apple", label: "apple" },
	{ value: "banana", label: "banana" },
	{ value: "cherry", label: "cherry" },
	{ value: "date", label: "date" },
	{ value: "elderberry", label: "elderberry" },
];

const roles: MultiSelectOption[] = [
	{ value: "admin", label: "admin", description: "Full system access" },
	{ value: "editor", label: "editor", description: "Can edit content" },
	{ value: "viewer", label: "viewer", description: "Read-only access" },
	{ value: "guest", label: "guest", description: "Limited access", disabled: true },
];

const tags: MultiSelectOption[] = [
	{ value: "urgent", label: "urgent" },
	{ value: "bug", label: "bug" },
	{ value: "feature", label: "feature" },
	{ value: "docs", label: "documentation" },
	{ value: "help", label: "help wanted" },
];

export function MultiSelectDemo() {
	const [selectedFruits, setSelectedFruits] = createSignal<string[]>(["apple"]);
	const [searchableFruits, setSearchableFruits] = createSignal<string[]>([]);
	const [selectedRoles, setSelectedRoles] = createSignal<string[]>([]);
	const [limitedSelection, setLimitedSelection] = createSignal<string[]>([]);
	const [leftLayout, setLeftLayout] = createSignal<string[]>(["apple"]);
	const [belowLayout, setBelowLayout] = createSignal<string[]>(["banana"]);
	const [modalOpen, setModalOpen] = createSignal(false);
	const [modalSelection, setModalSelection] = createSignal<string[]>([]);
	const [clipSelection, setClipSelection] = createSignal<string[]>([]);

	return (
		<DemoContainer title="MultiSelect">
			<div class="demo-section">
				<h4>basic usage</h4>
				<MultiSelect
					options={fruits}
					value={selectedFruits()}
					onChange={setSelectedFruits}
					placeholder="select fruits..."
				/>
			</div>

			<div class="demo-section" id="multi-select-searchable-demo">
				<h4>searchable</h4>
				<p class="demo-hint">Type to filter options</p>
				<MultiSelect
					options={fruits}
					value={searchableFruits()}
					onChange={setSearchableFruits}
					searchable
					searchPlaceholder="search fruits..."
					placeholder="select fruits..."
				/>
			</div>

			<div class="demo-section">
				<h4>with descriptions</h4>
				<MultiSelect
					options={roles}
					value={selectedRoles()}
					onChange={setSelectedRoles}
					placeholder="assign roles..."
					addLabel="assign"
				/>
			</div>

			<div class="demo-section">
				<h4>max selection (2)</h4>
				<p class="demo-hint">Limited to 2 items. Button disables when limit reached.</p>
				<MultiSelect
					options={tags}
					value={limitedSelection()}
					onChange={setLimitedSelection}
					max={2}
					placeholder="select up to 2 tags..."
				/>
			</div>

			<div class="demo-section">
				<h4>layout options</h4>
				<div class="stack">
					<div>
						<p class="demo-hint">Right (default)</p>
						<MultiSelect
							options={fruits}
							value={selectedFruits()}
							onChange={setSelectedFruits}
							placeholder="button on right..."
							layout="right"
						/>
					</div>
					<div>
						<p class="demo-hint">Left</p>
						<MultiSelect
							options={fruits}
							value={leftLayout()}
							onChange={setLeftLayout}
							placeholder="button on left..."
							layout="left"
						/>
					</div>
					<div>
						<p class="demo-hint">Below</p>
						<MultiSelect
							options={fruits}
							value={belowLayout()}
							onChange={setBelowLayout}
							placeholder="button below..."
							layout="below"
						/>
					</div>
				</div>
			</div>

			<div class="demo-section" id="multi-select-in-modal-demo">
				<h4>in a modal</h4>
				<p class="demo-hint">Escape closes the open menu first, then the dialog.</p>
				<Button variant="secondary" onClick={() => setModalOpen(true)}>open modal</Button>
				<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
					<ModalHeader>
						<ModalTitle>pick tags</ModalTitle>
					</ModalHeader>
					<ModalBody>
						<MultiSelect
							options={tags}
							value={modalSelection()}
							onChange={setModalSelection}
							searchable
							searchPlaceholder="search tags..."
							placeholder="select tags..."
						/>
					</ModalBody>
					<ModalFooter>
						<Button variant="secondary" onClick={() => setModalOpen(false)}>done</Button>
					</ModalFooter>
				</Modal>
			</div>

			<div class="demo-section" id="multi-select-clip-demo">
				<h4>inside a clipped container</h4>
				<p class="demo-hint">The open menu escapes the overflow: hidden ancestor (and the transformed wrapper around it) via the top layer.</p>
				<div style={{ transform: "translateZ(0)" }}>
					<div style={{ overflow: "hidden", padding: "var(--space-xs)" }}>
						<MultiSelect
							options={fruits}
							value={clipSelection()}
							onChange={setClipSelection}
							placeholder="select fruits..."
						/>
					</div>
				</div>
			</div>

			<div class="demo-section">
				<h4>disabled</h4>
				<MultiSelect
					options={fruits}
					value={["apple", "banana"]}
					onChange={() => {}}
					disabled
					placeholder="disabled..."
				/>
			</div>
		</DemoContainer>
	);
}

export default MultiSelectDemo;
