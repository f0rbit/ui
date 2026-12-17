import { Stat } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function StatDemo() {
	return (
		<DemoContainer title="Stat">
			<div class="demo-section">
				<h4>basic stats</h4>
				<div class="cluster">
					<Stat value={1234} label="total users" />
					<Stat value="99.9%" label="uptime" />
					<Stat value="$12,345" label="revenue" />
				</div>
			</div>

			<div class="demo-section">
				<h4>stats grid</h4>
				<div class="grid" style="--grid-min: 120px">
					<Stat value={42} label="active projects" />
					<Stat value={128} label="team members" />
					<Stat value="2.5k" label="commits" />
					<Stat value="99%" label="test coverage" />
				</div>
			</div>

			<div class="demo-section">
				<h4>with a delta</h4>
				<div class="cluster">
					<Stat value="1,204" label="requests" delta={{ value: "+12%", tone: "success", direction: "up" }} />
					<Stat value="3" label="errors" delta={{ value: "+2", tone: "error", direction: "up" }} />
					<Stat value="182ms" label="p95" delta={{ value: "no change", direction: "flat" }} />
				</div>
			</div>

			<div class="demo-section">
				<h4>large numbers</h4>
				<div class="cluster">
					<Stat value="1.2M" label="downloads" />
					<Stat value="50k+" label="stars" />
					<Stat value="3.2k" label="contributors" />
				</div>
			</div>
		</DemoContainer>
	);
}

export default StatDemo;
