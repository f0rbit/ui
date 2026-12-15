import { Show, createSignal } from "solid-js";
import {
	Button,
	Combobox,
	FormField,
	Modal,
	ModalBody,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	type ComboboxOption,
} from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const repos: ComboboxOption<string>[] = [
	{ value: "atlas", label: "Atlas", description: "Infra dashboards", keywords: "infra" },
	{ value: "pulse", label: "Pulse", description: "Metrics ingest" },
	{ value: "vault", label: "Vault", description: "Secrets broker", disabled: true },
	{ value: "devpad", label: "Devpad", description: "Tasks and reviews" },
];

const recentQueries: ComboboxOption<string>[] = [
	{ value: "deploy failed staging", label: "deploy failed staging" },
	{ value: "p95 latency", label: "p95 latency" },
	{ value: "toast aria", label: "toast aria" },
];

export function ComboboxDemo() {
	const [repo, setRepo] = createSignal<string | null>("atlas");
	const [query, setQuery] = createSignal("");
	const [committed, setCommitted] = createSignal("");
	const [modalOpen, setModalOpen] = createSignal(false);
	const [modalRepo, setModalRepo] = createSignal<string | null>(null);
	const [clipRepo, setClipRepo] = createSignal<string | null>(null);

	return (
		<DemoContainer title="Combobox">
			<div class="demo-section" id="combobox-select-demo">
				<h4>select mode</h4>
				<FormField label="repo">
					<Combobox
						label="repo"
						options={repos}
						value={repo()}
						onChange={setRepo}
						clearable
						placeholder="Pick a repo…"
						emptyState={<span>No repo matches</span>}
					/>
				</FormField>
			</div>

			<div class="demo-section" id="combobox-free-demo">
				<h4>free mode</h4>
				<FormField label="search runs">
					<Combobox
						mode="free"
						label="search runs"
						options={recentQueries}
						value={query()}
						onChange={setQuery}
						onCommit={setCommitted}
						placeholder="Search runs… (Enter commits)"
					/>
				</FormField>
				<Show when={committed()}>
					<p class="text-muted text-xs">committed: {committed()}</p>
				</Show>
			</div>

			<div class="demo-section" id="combobox-in-modal-demo">
				<h4>inside a modal</h4>
				<div class="cluster">
					<Button variant="secondary" onClick={() => setModalOpen(true)}>
						open repo modal
					</Button>
				</div>
				<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
					<ModalHeader>
						<ModalTitle>move run</ModalTitle>
					</ModalHeader>
					<ModalBody>
						<FormField label="repo">
						<Combobox label="repo" options={repos} value={modalRepo()} onChange={setModalRepo} autofocus placeholder="Pick a repo…" />
					</FormField>
					</ModalBody>
					<ModalFooter>
						<Button variant="secondary" onClick={() => setModalOpen(false)}>
							close
						</Button>
					</ModalFooter>
				</Modal>
			</div>

			<div class="demo-section" id="combobox-clip-demo">
				<h4>escapes clipping</h4>
				<div style="overflow: hidden; padding: 1rem; container-type: inline-size; transform: translateX(0);">
					<FormField label="repo">
						<Combobox label="repo" options={repos} value={clipRepo()} onChange={setClipRepo} />
					</FormField>
				</div>
			</div>
		</DemoContainer>
	);
}
