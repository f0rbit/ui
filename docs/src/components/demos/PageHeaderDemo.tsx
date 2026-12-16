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

			<div class="demo-section">
				<h4>actionsAlign="center": actions on the title row</h4>
				<PageHeader
					title="run 41"
					meta={<Badge variant="warning">awaiting approval</Badge>}
					description="deploy · production · started 4 minutes ago"
					actionsAlign="center"
					actions={<Button variant="secondary">cancel</Button>}
				/>
			</div>
		</DemoContainer>
	);
}

export default PageHeaderDemo;
