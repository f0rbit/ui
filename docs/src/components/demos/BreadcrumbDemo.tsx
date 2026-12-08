import { Breadcrumb } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function BreadcrumbDemo() {
	return (
		<DemoContainer title="Breadcrumb">
			<div class="demo-section">
				<Breadcrumb items={[{ label: "projects", href: "#" }, { label: "devpad", href: "#" }, { label: "pipelines" }]} />
			</div>
		</DemoContainer>
	);
}
