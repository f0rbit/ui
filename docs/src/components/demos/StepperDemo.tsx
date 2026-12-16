import { Stepper, Step } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function StepperDemo() {
	return (
		<DemoContainer title="Stepper">
			<div class="demo-section">
				<h4>horizontal (default)</h4>
				<Stepper>
					<Step title="account" description="Create your account" status="completed" />
					<Step title="profile" description="Set up your profile" status="current" />
					<Step title="review" description="Review and submit" status="upcoming" />
				</Stepper>
			</div>

			<div class="demo-section">
				<h4>vertical</h4>
				<Stepper orientation="vertical">
					<Step title="order placed" description="Your order has been placed" status="completed" />
					<Step title="processing" description="We are processing your order" status="completed" />
					<Step title="shipping" description="Your order is on the way" status="current" />
					<Step title="delivered" description="Package delivered" status="upcoming" />
				</Stepper>
			</div>

			<div class="demo-section">
				<h4>simple steps</h4>
				<Stepper>
					<Step title="step 1" status="completed" />
					<Step title="step 2" status="completed" />
					<Step title="step 3" status="current" />
					<Step title="step 4" status="upcoming" />
					<Step title="step 5" status="upcoming" />
				</Stepper>
			</div>
		</DemoContainer>
	);
}

export default StepperDemo;
