import { Tooltip, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function TooltipDemo() {
	return (
		<DemoContainer title="Tooltip">
			<div class="demo-section">
				<h4>placement</h4>
				<div class="cluster">
					<Tooltip content="Copies the run id">
						<Button variant="secondary">top</Button>
					</Tooltip>
					<Tooltip content="Opens in a new tab" placement="bottom">
						<Button variant="secondary">bottom</Button>
					</Tooltip>
				</div>
			</div>
		</DemoContainer>
	);
}

export default TooltipDemo;
