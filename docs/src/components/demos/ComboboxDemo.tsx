import { Show, createSignal } from "solid-js";
import {
	Button,
	Combobox,
	Modal,
	ModalBody,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	Toggle,
	type ComboboxLoader,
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

const people: readonly string[] = [
	"Ada Lovelace",
	"Alan Turing",
	"Grace Hopper",
	"Margaret Hamilton",
	"Edsger Dijkstra",
];

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const to_options = (names: readonly string[]): ComboboxOption<string>[] =>
	names.map((name) => ({
		value: name.toLowerCase().replace(/\s+/g, "-"),
		label: name,
	}));

const search_people = (query: string): ComboboxOption<string>[] => {
	const q = query.trim().toLowerCase();
	return to_options(people.filter((name) => (q === "" ? true : name.toLowerCase().includes(q))));
};

export function ComboboxDemo() {
	const [repo, setRepo] = createSignal<string | null>("atlas");
	const [query, setQuery] = createSignal("");
	const [committed, setCommitted] = createSignal("");
	const [modalOpen, setModalOpen] = createSignal(false);
	const [modalRepo, setModalRepo] = createSignal<string | null>(null);
	const [clipRepo, setClipRepo] = createSignal<string | null>(null);
	const [denseRepo, setDenseRepo] = createSignal<string | null>(null);
	const [slow, setSlow] = createSignal(false);
	const [assignee, setAssignee] = createSignal<ComboboxOption<string> | null>(null);
	const [reviewer, setReviewer] = createSignal<ComboboxOption<string> | null>(null);
	let load_count = 0;

	// Reading `slow()` inside the loader is a tracked read of the async memo's
	// compute, so the toggle deterministically changes the delay: open (fast,
	// 200ms — results land), flip the toggle, reopen — the refetch runs at
	// 1200ms and keeps the previous rows on screen while pending. That's the
	// pending state the docs-shots check asserts on, no timing games needed.
	const people_load: ComboboxLoader<string> = async (q_text, signal) => {
		await wait(slow() ? 1200 : 200);
		if (signal.aborted) return [];
		return search_people(q_text);
	};

	// Deterministic failure fake: the first load rejects, every later attempt
	// (Retry, a reopened panel) succeeds.
	const flaky_load: ComboboxLoader<string> = async (q_text) => {
		await wait(200);
		load_count += 1;
		if (load_count === 1) return Promise.reject(new Error("search is down"));
		return search_people(q_text);
	};

	// The panel's own mousedown preventDefault keeps focus on the input for the
	// Retry press; the row needs no handler of its own.
	const error_state = (error: unknown, retry: () => void) => (
		<div class="combobox-failed">
			<span>Couldn't load results ({error instanceof Error ? error.message : String(error)})</span>
			<Button variant="secondary" size="sm" onClick={retry}>
				Retry
			</Button>
		</div>
	);

	return (
		<DemoContainer title="Combobox">
			<div class="demo-section" id="combobox-select-demo">
				<h4>select mode</h4>
				<Combobox
					label="repo"
					options={repos}
					value={repo()}
					onChange={setRepo}
					clearable
					placeholder="Pick a repo…"
					emptyState={<span>No repo matches</span>}
				/>
			</div>

			<div class="demo-section" id="combobox-free-demo">
				<h4>free mode</h4>
				<Combobox
					mode="free"
					label="search runs"
					options={recentQueries}
					value={query()}
					onChange={setQuery}
					onCommit={setCommitted}
					placeholder="Search runs… (Enter commits)"
				/>
				<Show when={committed()}>
					<p class="text-muted text-xs">committed: {committed()}</p>
				</Show>
			</div>

			<div class="demo-section" id="combobox-async-demo">
				<h4>async options</h4>
				<p class="demo-hint">
					The loader runs only while the panel is open: once on open, then on the debounced query. While a
					refetch runs, the previous results stay on screen with a Searching… row. Flip "slow search" and
					reopen the panel to catch the refetch — clicking away blurs the panel closed.
				</p>
				<div class="stack stack-sm">
					<div class="cluster">
						<Toggle label="slow search" checked={slow()} onChange={() => setSlow(!slow())} />
					</div>
					<Combobox
						label="assignee"
						loadOptions={people_load}
						value={assignee()}
						onChange={setAssignee}
						clearable
						placeholder="Search people…"
						debounceMs={150}
					/>
				</div>
				<Show when={assignee()}>
					<p class="text-muted text-xs">assigned: {assignee()?.label}</p>
				</Show>
			</div>

			<div class="demo-section" id="combobox-async-error-demo">
				<h4>load failure and retry</h4>
				<p class="demo-hint">
					The first load rejects; the panel shows the error row and Retry re-runs the loader, which succeeds.
				</p>
				<Combobox
					label="reviewer"
					loadOptions={flaky_load}
					value={reviewer()}
					onChange={setReviewer}
					clearable
					placeholder="Search people…"
					debounceMs={150}
					errorState={error_state}
				/>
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
						<Combobox
							label="repo"
							options={repos}
							value={modalRepo()}
							onChange={setModalRepo}
							placeholder="Pick a repo…"
						/>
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
					<Combobox label="repo" options={repos} value={clipRepo()} onChange={setClipRepo} />
				</div>
			</div>

			<div class="demo-section" id="combobox-dense-demo">
				<h4>in a table cell</h4>
				<p class="demo-hint">hideLabel drops the caption; the label stays the accessible name.</p>
				<Combobox
				label="repo"
				options={repos}
				value={denseRepo()}
				onChange={setDenseRepo}
				hideLabel
				placeholder="Pick a repo…"
			/>
			</div>
		</DemoContainer>
	);
}

export default ComboboxDemo;
