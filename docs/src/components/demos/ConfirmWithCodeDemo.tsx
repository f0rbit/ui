import { createSignal } from "solid-js";
import { AlertDialog, Badge, Button, IconArrowRight, IconCommand, ImpactPreview, Kbd, OtpInput, Toaster, toast, type ImpactMember } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

/** Production swaps this for a call to the real verification service. */
export type CodeVerifier = {
	verify(code: string): Promise<void>;
	/** Every code that was submitted, in order. */
	attempts: string[];
};

const MAX_ATTEMPTS = 3;
const ACCEPTED_CODE = "482916";

const timeout = (run: () => void) => {
	setTimeout(run, 200);
};

/** In-memory verifier: accepts one code, rejects the rest. `schedule` decides when an attempt settles. */
export const createFakeVerifier = (accepted: string, schedule: (run: () => void) => void = timeout): CodeVerifier => {
	const attempts: string[] = [];
	const left = () => Math.max(0, MAX_ATTEMPTS - attempts.length);
	return {
		attempts,
		verify: (code) =>
			new Promise<void>((resolve, reject: (reason: Error) => void) => {
				attempts.push(code);
				schedule(() => {
					if (code === accepted) resolve();
					else reject(new Error(`That code didn't match. ${String(left())} attempts left.`));
				});
			}),
	};
};

const member = (name: string, role: string): ImpactMember => ({ id: name.toLowerCase().replaceAll(" ", "-"), name, role });

const gaining = ["Aiko Tanaka", "Ben Carter", "Chloé Martin", "Dev Patel", "Elif Yılmaz", "Felix Braun", "Grace Liu", "Hugo Lambert", "Inès Costa"].map(
	(name) => member(name, "developer"),
);
const keeping = ["Priya Raman", "Jonas Weber", "Mateo Silva", "Noah Kim", "Lena Ortiz", "Sam Okafor"].map((name) =>
	member(name, "developer"),
);
const losing: ImpactMember[] = [
	{ id: "kai-brennan", name: "Kai Brennan", detail: "2 open review requests will be unassigned", role: "guest" },
];

const CODE_ID = "confirm-code-input";
const ERROR_ID = "confirm-code-error";

const codeField = () => document.querySelector<HTMLInputElement>(`#${CODE_ID}`) ?? undefined;

export function ConfirmWithCodeDemo() {
	const makeVerifier = () => createFakeVerifier(ACCEPTED_CODE);
	let verifier = makeVerifier();
	const [open, setOpen] = createSignal(false);
	const [applied, setApplied] = createSignal(false);
	const [code, setCode] = createSignal("");
	const [failed, setFailed] = createSignal(false);

	const openDialog = () => {
		verifier = makeVerifier();
		setCode("");
		setFailed(false);
		setOpen(true);
	};

	const confirm = () => {
		setFailed(false);
		return verifier.verify(code()).then(
			() => {
				setApplied(true);
				setOpen(false);
				toast({ tone: "success", title: "Access updated" });
			},
			(error: Error) => {
				setFailed(true);
				throw error;
			},
		);
	};

	return (
		<DemoContainer title="Confirm with a code">
			<div class="demo-section" id="confirm-with-code-demo">
				<h4>preview, then a code, then apply</h4>
				<p class="demo-hint">
					Apply change opens a dialog that asks for a code (this fake accepts <code>{ACCEPTED_CODE}</code>). A wrong code
					shows its message under the field and puts focus back in the field.
				</p>
				<div class="stack">
					<div class="row">
						<Badge>{applied() ? "Engineering" : "Platform team + 1 guest"}</Badge>
						<IconArrowRight size="1em" />
						<Badge variant="accent">Engineering</Badge>
					</div>
					<ImpactPreview
						id="confirm-with-code-preview"
						label="access · billing-api"
						removed={applied() ? [] : losing}
						added={applied() ? [] : gaining}
						unchanged={applied() ? [...keeping, ...gaining] : keeping}
						unchangedSummary={applied() ? "Engineering" : "Platform team"}
					/>
					<div class="row row-end">
						<Button variant="secondary" size="sm" disabled={!applied()} onClick={() => setApplied(false)}>
							Reset
						</Button>
						<Button variant="primary" size="sm" disabled={applied()} onClick={openDialog}>
							Apply change
						</Button>
					</div>
				</div>

				<AlertDialog
					open={open()}
					title="Enter the code we sent"
					description="To priya@halden.dev, to let 9 people into billing-api and remove 1."
					confirmLabel="Verify"
					confirmDisabled={code().length < 6}
					initialFocus={codeField}
					retryFocus={() => {
						const field = codeField();
						field?.select();
						return field;
					}}
					errorMessage={(error) => (
						<span id={ERROR_ID}>{error instanceof Error ? error.message : "That didn't work. Try again."}</span>
					)}
					onConfirm={confirm}
					onCancel={() => setOpen(false)}
				>
					<div class="stack">
						<OtpInput
							id={CODE_ID}
							label="Verification code"
							hideLabel
							value={code()}
							onValueChange={setCode}
							error={failed()}
							aria-describedby={failed() ? ERROR_ID : undefined}
						/>
						<div class="row">
							<span class="demo-hint">
								Paste works ·{" "}
								<Kbd>
									<IconCommand size="1em" label="Command" />V
								</Kbd>
							</span>
							<Button variant="ghost" size="sm">
								Resend code
							</Button>
						</div>
					</div>
				</AlertDialog>
				<Toaster />
			</div>
		</DemoContainer>
	);
}

export default ConfirmWithCodeDemo;
