import { Skeleton } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function SkeletonDemo() {
	return (
		<DemoContainer title="Skeleton">
			<div class="demo-section">
				<h4>Lines</h4>
				<Skeleton lines={3} />
			</div>

			<div class="demo-section">
				<h4>Rows</h4>
				<Skeleton rows={2} />
			</div>

			<div class="demo-section">
				<h4>Single bar</h4>
				<Skeleton width="8rem" height="1.5rem" />
			</div>
		</DemoContainer>
	);
}
