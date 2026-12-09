import { createSignal } from "solid-js";
import { Input, Textarea, Select } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function InputDemo() {
	const [notes, setNotes] = createSignal("Ship the release notes.\nThen tag v0.2.4.");
	const [plan, setPlan] = createSignal("2");
	return (
		<DemoContainer title="Input">
			<div class="demo-section">
				<h4>input</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<Input placeholder="enter your name..." />
					<Input placeholder="error state" error />
					<Input placeholder="disabled" disabled />
					<Input type="password" placeholder="password" />
				</div>
			</div>

			<div class="demo-section">
				<h4>textarea</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<Textarea placeholder="enter a longer message..." />
					<Textarea placeholder="error state" error />
					<Textarea placeholder="disabled" disabled />
				</div>
			</div>

			<div class="demo-section">
				<h4>select</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<Select>
						<option value="">select an option</option>
						<option value="1">option 1</option>
						<option value="2">option 2</option>
						<option value="3">option 3</option>
					</Select>
					<Select error>
						<option value="">selection required</option>
						<option value="1">option 1</option>
					</Select>
					<Select disabled>
						<option value="">disabled select</option>
					</Select>
				</div>
			</div>
			<div class="demo-section">
				<h4>bound value</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<Textarea
						data-demo="bound"
						rows={3}
						value={notes()}
						onInput={(e) => setNotes(e.currentTarget.value)}
					/>
					<Select data-demo="bound" value={plan()} onChange={(e) => setPlan(e.currentTarget.value)}>
						<option value="1">option 1</option>
						<option value="2">option 2</option>
						<option value="3">option 3</option>
					</Select>
				</div>
			</div>
		</DemoContainer>
	);
}
