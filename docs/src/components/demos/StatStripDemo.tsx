import { Stat, StatStrip } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function StatStripDemo() {
	return (
		<DemoContainer title="StatStrip">
			<div class="demo-section">
				<h4>from items, with deltas</h4>
				<StatStrip
					label="last 24 hours"
					items={[
						{ value: "1,204", label: "requests", delta: { value: "+12% vs yesterday", tone: "success", direction: "up" } },
						{ value: "3", label: "errors", delta: { value: "+2", tone: "error", direction: "up" } },
						{ value: "182ms", label: "p95 latency", delta: { value: "no change", direction: "flat" } },
						{ value: "99.9%", label: "uptime" },
					]}
				/>
			</div>

			<div class="demo-section">
				<h4>six stats in three columns, from children</h4>
				<p class="demo-hint">At most two columns on narrow screens; an unfilled last row stays blank.</p>
				<StatStrip label="pipeline totals" columns={3}>
					<Stat value="48" label="runs" />
					<Stat value="41" label="completed" />
					<Stat value="2" label="in flight" />
					<Stat value="5" label="failed" delta={{ value: "−3 this week", tone: "success", direction: "down" }} />
					<Stat value="4m 12s" label="p50 duration" />
					<Stat value="9m 40s" label="p95 duration" />
				</StatStrip>
			</div>
		</DemoContainer>
	);
}
