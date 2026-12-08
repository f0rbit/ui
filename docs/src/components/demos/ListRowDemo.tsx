import { ListRow, Avatar, Badge, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ListRowDemo() {
	return (
		<DemoContainer title="ListRow">
			<div class="demo-section">
				<div class="stack stack-sm">
					<ListRow
						leading={<Avatar name="Ada Lovelace" size="sm" />}
						title="Ada Lovelace"
						subtitle="approved the production gate"
						href="#"
						trailing={<Badge variant="success">approved</Badge>}
					/>
					<ListRow
						title="run_7f3a"
						subtitle="waiting on you"
						onClick={() => undefined}
						selected
						trailing={<Button variant="primary" size="sm">Approve</Button>}
					/>
				</div>
			</div>
		</DemoContainer>
	);
}
