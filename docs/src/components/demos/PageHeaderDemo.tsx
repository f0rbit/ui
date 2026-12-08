import { PageHeader, Breadcrumb, Badge, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function PageHeaderDemo() {
	return (
		<DemoContainer title="PageHeader">
			<div class="demo-section">
				<PageHeader
					breadcrumb={<Breadcrumb items={[{ label: "projects", href: "#" }, { label: "devpad" }]} />}
					title="pipelines"
					meta={<Badge variant="success">healthy</Badge>}
					description="Every run for this project, newest first."
					actions={<Button variant="primary">new run</Button>}
				/>
			</div>
		</DemoContainer>
	);
}
