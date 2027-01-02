import { createSignal } from "solid-js";
import { FormField, IconCommand, Kbd, OtpInput } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const wrongCode = "482916";

export function OtpInputDemo() {
	const [code, setCode] = createSignal("");
	const [pasted, setPasted] = createSignal("");
	const [completions, setCompletions] = createSignal(0);
	const [recovery, setRecovery] = createSignal("A1B2");

	return (
		<DemoContainer title="OtpInput">
			<div class="demo-section" data-demo="typing">
				<h4>typing</h4>
				<p class="demo-hint">
					One real input drawn as slots: type digits, use the arrow keys to move between slots, or paste. Letters are
					ignored.
				</p>
				<OtpInput id="otp-type" label="Verification code" value={code()} onValueChange={setCode} />
				<p class="demo-hint">
					Paste works ·{" "}
					<Kbd>
						<IconCommand size="1em" label="Command" />V
					</Kbd>{" "}
					· value <code id="otp-type-value">{code() === "" ? "(empty)" : code()}</code>
				</p>
			</div>

			<div class="demo-section" data-demo="paste">
				<h4>paste and onComplete</h4>
				<p class="demo-hint">
					Paste "123 456": the spaces are dropped, the code fills in one step and onComplete fires once.
				</p>
				<OtpInput
					id="otp-paste"
					label="Pasted code"
					value={pasted()}
					onValueChange={setPasted}
					onComplete={() => setCompletions((count) => count + 1)}
				/>
				<p class="demo-hint">
					completed <output id="otp-paste-count">{String(completions())}</output> time(s) · value{" "}
					<code id="otp-paste-value">{pasted() === "" ? "(empty)" : pasted()}</code>
				</p>
			</div>

			<div class="demo-section" data-demo="error">
				<h4>error</h4>
				<p class="demo-hint">
					The soft red edge is decorative: the error is carried by aria-invalid and the visible message that
					aria-describedby links to.
				</p>
				<OtpInput
					id="otp-error-input"
					label="Wrong code"
					defaultValue={wrongCode}
					error
					aria-describedby="otp-error-msg"
				/>
				<p
					id="otp-error-msg"
					class="demo-hint"
					style="color: var(--error-fg); font-size: var(--text-xs); margin-top: var(--space-ms)"
				>
					That code didn't match. 2 attempts left.
				</p>
			</div>

			<div class="demo-section" data-demo="formfield">
				<h4>in a FormField, one group of four</h4>
				<p class="demo-hint">
					groups={"{[4]}"} sets both the layout and the length; charset="alphanumeric" uppercases letters. FormField
					supplies the label and the alert text.
				</p>
				<FormField
					label="Recovery code"
					id="otp-recovery"
					error={recovery().length === 4 ? "That recovery code was already used." : undefined}
				>
					<OtpInput
						id="otp-recovery"
						label="Recovery code"
						hideLabel
						groups={[4]}
						charset="alphanumeric"
						value={recovery()}
						onValueChange={setRecovery}
						error={recovery().length === 4}
					/>
				</FormField>
			</div>

			<div class="demo-section" data-demo="disabled">
				<h4>disabled</h4>
				<OtpInput label="Locked code" defaultValue="4829" disabled />
			</div>
		</DemoContainer>
	);
}

export default OtpInputDemo;
