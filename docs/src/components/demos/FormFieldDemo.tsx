import { createSignal } from "solid-js";
import { FormField, Input, Select, Textarea } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function FormFieldDemo() {
	const [email, setEmail] = createSignal("");
	const emailError = () => {
		if (!email()) return undefined;
		if (!email().includes("@")) return "Please enter a valid email address";
		return undefined;
	};

	return (
		<DemoContainer title="FormField">
			<div class="demo-section">
				<h4>basic with input</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<FormField label="username" id="username">
						<Input id="username" placeholder="enter username" />
					</FormField>
				</div>
			</div>

			<div class="demo-section">
				<h4>with description</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<FormField
						label="password"
						description="Must be at least 8 characters with one number"
						id="password"
					>
						<Input id="password" type="password" placeholder="enter password" />
					</FormField>
				</div>
			</div>

			<div class="demo-section">
				<h4>with error state</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<FormField
						label="email"
						description="We'll never share your email"
						error={emailError()}
						id="email"
					>
						<Input
							id="email"
							type="email"
							placeholder="you@example.com"
							value={email()}
							onInput={(e) => setEmail(e.currentTarget.value)}
							error={!!emailError()}
						/>
					</FormField>
					<FormField label="static error example" error="This field is required" id="static-error">
						<Input id="static-error" placeholder="enter value" error />
					</FormField>
				</div>
			</div>

			<div class="demo-section">
				<h4>required field</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<FormField label="full name" required id="fullname">
						<Input id="fullname" placeholder="John Doe" />
					</FormField>
					<FormField label="role" required id="role">
						<Select id="role">
							<option value="">select a role</option>
							<option value="admin">admin</option>
							<option value="user">user</option>
							<option value="guest">guest</option>
						</Select>
					</FormField>
				</div>
			</div>

			<div class="demo-section">
				<h4>with textarea</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<FormField
						label="bio"
						description="Tell us a little about yourself"
						id="bio"
					>
						<Textarea id="bio" placeholder="I'm a software developer who..." />
					</FormField>
				</div>
			</div>
		</DemoContainer>
	);
}
