import { Skeleton } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function SkeletonDemo() {
	return (
		<DemoContainer title="Skeleton">
			<div class="demo-section">
				<h4>lines</h4>
				<Skeleton lines={3} />
			</div>

			<div class="demo-section">
				<h4>rows</h4>
				<Skeleton rows={2} />
			</div>

			<div class="demo-section">
				<h4>single bar</h4>
				<Skeleton width="8rem" height="1.5rem" />
			</div>
		</DemoContainer>
	);
}

export default SkeletonDemo;
