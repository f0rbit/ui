import { ErrorState, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ErrorStateDemo() {
	return (
		<DemoContainer title="ErrorState">
			<div class="demo-section">
				<h4>not found, left-aligned</h4>
				<ErrorState
					level={2}
					code="error 404 · not_found"
					title="page not found"
					description="This project doesn't exist, or you don't have access to it."
					actions={
						<>
							<Button variant="primary">go to projects</Button>
							<Button variant="ghost">report a broken link</Button>
						</>
					}
				/>
			</div>

			<div class="demo-section">
				<h4>signed out, centred</h4>
				<ErrorState
					level={2}
					align="center"
					code="401"
					title="sign in to continue"
					description="Your session has ended. Sign in again to pick up where you left off."
					actions={<Button variant="primary">sign in with github</Button>}
				/>
			</div>
		</DemoContainer>
	);
}
