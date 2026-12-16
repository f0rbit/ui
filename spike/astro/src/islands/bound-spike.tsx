import { createSignal } from "solid-js";
import { Select, Textarea } from "@f0rbit/ui";

/**
 * A Textarea after Selects and other Textareas in one island (the docs Input demo's shape). The
 * server once allocated a hydration id for the `{props.value}` child that the client never did, so
 * every later sibling's key drifted and its markup was recreated detached (the value vanished).
 */
export default function BoundSpike() {
	const [notes, setNotes] = createSignal("Ship the release notes.\nThen tag v0.2.4.");
	const [plan, setPlan] = createSignal("2");
	return (
		<div id="probe-bound">
			<div>
				<Textarea placeholder="x" />
				<Select>
					<option value="1">1</option>
				</Select>
				<Textarea value="static" />
			</div>
			<div>
				<Select>
					<option value="1">1</option>
				</Select>
				<Textarea value="static" />
			</div>
			<div>
				<Textarea placeholder="x" />
				<Select>
					<option value="">1</option>
					<option value="1">1</option>
				</Select>
				<Select error>
					<option value="1">1</option>
				</Select>
				<Select disabled>
					<option value="">d</option>
				</Select>
				<Textarea id="probe-static-textarea" value="plain text" />
			</div>
			<Textarea id="probe-bound-textarea" rows={3} value={notes()} onInput={(e) => setNotes(e.currentTarget.value)} />
			<Select id="probe-bound-select" value={plan()} onChange={(e) => setPlan(e.currentTarget.value)}>
				<option value="1">option 1</option>
				<option value="2">option 2</option>
			</Select>
		</div>
	);
}
