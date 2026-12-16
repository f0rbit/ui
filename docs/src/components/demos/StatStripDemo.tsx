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
				<p class="demo-hint">At most two columns on narrow screens.</p>
				<StatStrip label="pipeline totals" columns={3}>
					<Stat value="48" label="runs" />
					<Stat value="41" label="completed" />
					<Stat value="2" label="in flight" />
					<Stat value="5" label="failed" delta={{ value: "−3 this week", tone: "success", direction: "down" }} />
					<Stat value="4m 12s" label="p50 duration" />
					<Stat value="9m 40s" label="p95 duration" />
				</StatStrip>
			</div>

			<div class="demo-section">
				<h4>a short last row stretches</h4>
				<p class="demo-hint">Three stats on a phone, five in four columns: the last row fills the width, no empty cells.</p>
				<div class="stack">
					<StatStrip
						label="three stats"
						columns={3}
						items={[
							{ value: "12", label: "projects" },
							{ value: "148", label: "open tasks" },
							{ value: "3", label: "waiting on you" },
						]}
					/>
					<StatStrip
						label="five stats"
						items={[
							{ value: "48", label: "runs" },
							{ value: "41", label: "completed" },
							{ value: "2", label: "in flight" },
							{ value: "5", label: "failed" },
							{ value: "4m 12s", label: "p50 duration" },
						]}
					/>
				</div>
			</div>
		</DemoContainer>
	);
}

export default StatStripDemo;
