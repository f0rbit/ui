import { KeyValue, KeyValueRow, Badge } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function KeyValueDemo() {
	return (
		<DemoContainer title="KeyValue">
			<div class="demo-section">
				<h4>from items</h4>
				<KeyValue
					items={[
						{ label: "status", value: <Badge variant="success">deployed</Badge> },
						{ label: "commit", value: "3f2c9ab", mono: true },
						{ label: "started", value: "2 minutes ago" },
					]}
				/>
			</div>

			<div class="demo-section">
				<h4>bare, from rows</h4>
				<KeyValue bare>
					<KeyValueRow label="owner" value="f0rbit" />
					<KeyValueRow label="package" value="devpad-pipelines" mono />
				</KeyValue>
			</div>
		</DemoContainer>
	);
}

export default KeyValueDemo;
