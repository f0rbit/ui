import { Kbd } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function KbdDemo() {
	return (
		<DemoContainer title="Kbd">
			<div class="demo-section">
				<p>
					Press <Kbd>⌘</Kbd> <Kbd>K</Kbd> to search, <Kbd>Esc</Kbd> to close.
				</p>
			</div>
		</DemoContainer>
	);
}
