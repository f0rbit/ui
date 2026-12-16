import { Status } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function StatusDemo() {
	return (
		<DemoContainer title="Status">
			<div class="demo-section">
				<h4>all states</h4>
				<div class="cluster">
					<Status state="active" />
					<Status state="inactive" />
					<Status state="error" />
					<Status state="pending" />
				</div>
			</div>

			<div class="demo-section">
				<h4>custom labels</h4>
				<div class="cluster">
					<Status state="active" label="online" />
					<Status state="inactive" label="offline" />
					<Status state="error" label="failed" />
					<Status state="pending" label="processing" />
				</div>
			</div>

			<div class="demo-section">
				<h4>dot variant</h4>
				<div class="cluster">
					<Status state="active" variant="dot" />
					<Status state="inactive" variant="dot" />
					<Status state="error" variant="dot" />
					<Status state="pending" variant="dot" />
					<Status state="error" variant="dot" label="feed failing" />
					<Status state="pending" variant="dot" style={{ "--status-dot-size": "8px" }} />
				</div>
			</div>

			<div class="demo-section">
				<h4>in context</h4>
				<div class="stack stack-sm" style="max-width: 320px">
					<div class="row row-between">
						<span>api server</span>
						<Status state="active" label="healthy" />
					</div>
					<div class="row row-between">
						<span>database</span>
						<Status state="pending" label="connecting" />
					</div>
					<div class="row row-between">
						<span>cache</span>
						<Status state="error" label="down" />
					</div>
				</div>
			</div>
		</DemoContainer>
	);
}

export default StatusDemo;
