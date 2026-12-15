import { createSignal } from "solid-js";
import { RadioGroup } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function RadioGroupDemo() {
	const [plan, setPlan] = createSignal("free");
	const [rollout, setRollout] = createSignal("onebox");
	const [region, setRegion] = createSignal("eu");
	const [channel, setChannel] = createSignal("staging");

	return (
		<DemoContainer title="RadioGroup">
			<div class="demo-section">
				<h4>basic group</h4>
				<RadioGroup
					label="Plan"
					value={plan()}
					onChange={setPlan}
					options={[
						{ value: "free", label: "Free" },
						{ value: "team", label: "Team" },
						{ value: "scale", label: "Scale" },
					]}
				/>
			</div>

			<div class="demo-section">
				<h4>with descriptions</h4>
				<div id="radio-group-vertical-demo">
					<RadioGroup
						label="Rollout"
						value={rollout()}
						onChange={setRollout}
						options={[
							{ value: "staging", label: "Staging", description: "Straight to staging on every push" },
							{ value: "onebox", label: "Onebox", description: "1% of production traffic first" },
							{ value: "full", label: "Full", description: "100% immediately", disabled: true },
						]}
					/>
				</div>
			</div>

			<div class="demo-section">
				<h4>horizontal</h4>
				<div id="radio-group-horizontal-demo">
					<RadioGroup
						label="Region"
						orientation="horizontal"
						value={region()}
						onChange={setRegion}
						options={[
							{ value: "eu", label: "EU" },
							{ value: "us", label: "US" },
							{ value: "apac", label: "APAC" },
						]}
					/>
				</div>
			</div>

			<div class="demo-section">
				<h4>disabled and error</h4>
				<div class="stack stack-sm">
					<RadioGroup
						label="Channel"
						disabled
						value={channel()}
						onChange={setChannel}
						options={[
							{ value: "staging", label: "Staging" },
							{ value: "production", label: "Production" },
						]}
					/>
					<RadioGroup
						label="Rollout"
						error
						value={rollout()}
						onChange={setRollout}
						options={[
							{ value: "staging", label: "Staging" },
							{ value: "onebox", label: "Onebox" },
						]}
					/>
				</div>
			</div>
		</DemoContainer>
	);
}
