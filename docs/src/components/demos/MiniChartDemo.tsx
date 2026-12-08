import { MiniChart } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function MiniChartDemo() {
	const DAY = 86_400_000;
	const start = Date.UTC(2026, 10, 24);
	const requests = [820, 910, 870, 1040, 1450, 1320, 1610].map((y, i) => ({ x: start + i * DAY, y }));
	const errors = [2, 1, 3, 0, 4, 1, 2].map((y, i) => ({ x: start + i * DAY, y }));
	return (
		<DemoContainer title="MiniChart">
			<div class="demo-section">
				<h4>Full, stacked</h4>
				<MiniChart
					ariaLabel="requests and errors"
					series={[
						{ id: "requests", label: "requests", points: requests },
						{ id: "errors", label: "errors", points: errors, tone: "error", band: "sub" },
					]}
				/>
			</div>

			<div class="demo-section">
				<h4>Compact</h4>
				<MiniChart size="compact" ariaLabel="requests" series={[{ id: "requests", label: "requests", points: requests }]} />
			</div>

			<div class="demo-section">
				<h4>Inline (no axes, no legend)</h4>
				<div style={{ width: "120px" }}>
					<MiniChart size="inline" ariaLabel="requests" series={[{ id: "requests", label: "requests", points: requests }]} />
				</div>
			</div>
		</DemoContainer>
	);
}
