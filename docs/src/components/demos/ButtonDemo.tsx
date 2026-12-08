import { Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const PlusIcon = () => (
	<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
		<path d="M8 3v10M3 8h10" />
	</svg>
);

const EditIcon = () => (
	<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
		<path d="M11.5 2.5l2 2L5 13H3v-2l8.5-8.5z" />
	</svg>
);

const TrashIcon = () => (
	<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
		<path d="M3 4h10M6 4V3a1 1 0 011-1h2a1 1 0 011 1v1m2 0v9a1 1 0 01-1 1H5a1 1 0 01-1-1V4h8z" />
	</svg>
);

const SettingsIcon = () => (
	<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
		<circle cx="8" cy="8" r="2" />
		<path d="M8 1v2M8 13v2M1 8h2M13 8h2M2.93 2.93l1.41 1.41M11.66 11.66l1.41 1.41M2.93 13.07l1.41-1.41M11.66 4.34l1.41-1.41" />
	</svg>
);

export function ButtonDemo() {
	return (
		<DemoContainer title="Button">
			<div class="demo-section">
				<h4>variants</h4>
				<div class="cluster">
					<Button variant="primary">primary</Button>
					<Button variant="secondary">secondary</Button>
					<Button variant="ghost">ghost</Button>
				</div>
			</div>

			<div class="demo-section">
				<h4>tones</h4>
				<div class="cluster">
					<Button variant="secondary" tone="error">delete</Button>
					<Button variant="primary" tone="success">approve</Button>
					<Button variant="secondary" tone="info">details</Button>
					<Button variant="ghost" tone="warning">retry</Button>
				</div>
			</div>

			<div class="demo-section">
				<h4>sizes</h4>
				<div class="cluster">
					<Button variant="primary" size="sm">small</Button>
					<Button variant="primary" size="md">medium</Button>
					<Button variant="primary" size="lg">large</Button>
				</div>
			</div>

			<div class="demo-section">
				<h4>states</h4>
				<div class="cluster">
					<Button variant="primary" loading>loading</Button>
					<Button variant="primary" disabled>disabled</Button>
				</div>
			</div>

			<div class="demo-section">
				<h4>icon button variants</h4>
				<div class="cluster">
					<Button variant="primary" icon label="add item"><PlusIcon /></Button>
					<Button icon label="edit" variant="secondary"><EditIcon /></Button>
					<Button icon label="settings" variant="ghost"><SettingsIcon /></Button>
					<Button icon label="delete" variant="secondary" tone="error"><TrashIcon /></Button>
				</div>
			</div>

			<div class="demo-section">
				<h4>icon button sizes</h4>
				<div class="cluster">
					<Button variant="primary" icon label="small" size="sm"><PlusIcon /></Button>
					<Button variant="primary" icon label="medium" size="md"><PlusIcon /></Button>
					<Button variant="primary" icon label="large" size="lg"><PlusIcon /></Button>
				</div>
			</div>

			<div class="demo-section">
				<h4>icon button states</h4>
				<div class="cluster">
					<Button variant="primary" icon label="loading" loading><PlusIcon /></Button>
					<Button variant="primary" icon label="disabled" disabled><PlusIcon /></Button>
				</div>
			</div>
		</DemoContainer>
	);
}
