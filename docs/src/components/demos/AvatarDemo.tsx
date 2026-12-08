import { Avatar, AvatarGroup } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function AvatarDemo() {
	return (
		<DemoContainer title="Avatar">
			<div class="demo-section">
				<h4>Sizes</h4>
				<div class="cluster">
					<Avatar name="Ada Lovelace" size="sm" />
					<Avatar name="Grace Hopper" />
					<Avatar name="Alan Turing" size="lg" />
				</div>
			</div>

			<div class="demo-section">
				<h4>Group</h4>
				<AvatarGroup
					label="Reviewers"
					max={3}
					items={[{ name: "Ada Lovelace" }, { name: "Grace Hopper" }, { name: "Alan Turing" }, { name: "Edsger Dijkstra" }]}
				/>
			</div>
		</DemoContainer>
	);
}
