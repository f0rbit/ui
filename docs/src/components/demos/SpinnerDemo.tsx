import { Spinner } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function SpinnerDemo() {
	return (
		<DemoContainer title="Spinner">
			<div class="demo-section">
				<h4>sizes</h4>
				<div class="cluster">
					<Spinner size="sm" />
					<Spinner size="md" />
					<Spinner size="lg" />
				</div>
			</div>

			<div class="demo-section">
				<h4>inline with text</h4>
				<div class="cluster">
					<span class="row">
						<Spinner size="sm" />
						loading content...
					</span>
				</div>
				<div class="cluster">
					<span class="row">
						fetching data
						<Spinner size="sm" />
					</span>
				</div>
			</div>
		</DemoContainer>
	);
}

export default SpinnerDemo;
