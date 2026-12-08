import { Popover, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function PopoverDemo() {
	return (
		<DemoContainer title="Popover">
			<div class="demo-section">
				<h4>basic</h4>
				<div class="cluster">
					<Popover label="run details" trigger={(trigger) => <Button variant="secondary" {...trigger}>details</Button>}>
						<div class="stack stack-sm">
							<strong>run_7f3a</strong>
							<span class="text-muted">Started 2 minutes ago by CI.</span>
						</div>
					</Popover>
					<Popover
						label="filters"
						placement="bottom-end"
						trigger={(trigger) => <Button variant="ghost" {...trigger}>filters</Button>}
					>
						<span class="text-muted">Filter controls go here.</span>
					</Popover>
				</div>
			</div>
		</DemoContainer>
	);
}
