import { Button, Toolbar, ToolbarSeparator } from "@f0rbit/ui";

/**
 * (c) Roving tabindex: on load the first entry is the only tab stop; ArrowLeft /
 * ArrowRight move focus and the tab stop follows.
 */
export default function ToolbarSpike() {
	return (
		<Toolbar id="probe-toolbar" label="Probe toolbar">
			<Button id="probe-tb-undo" variant="secondary">
				Undo
			</Button>
			<ToolbarSeparator />
			<Button id="probe-tb-redo" variant="secondary">
				Redo
			</Button>
			<ToolbarSeparator />
			<Button id="probe-tb-save" variant="secondary">
				Save
			</Button>
		</Toolbar>
	);
}
