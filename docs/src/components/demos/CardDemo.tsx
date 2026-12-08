import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, Button } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function CardDemo() {
	return (
		<DemoContainer title="Card">
			<div class="demo-section">
				<h4>outline (default)</h4>
				<Card>
					<CardHeader>
						<CardTitle>deploy target</CardTitle>
						<CardDescription>Where this project ships when a run is approved.</CardDescription>
					</CardHeader>
					<CardContent>
						<p>The border does the work: no fill or shadow at rest.</p>
					</CardContent>
					<CardFooter>
						<Button variant="secondary">cancel</Button>
						<Button variant="primary">save</Button>
					</CardFooter>
				</Card>
			</div>

			<div class="demo-section">
				<h4>elevated</h4>
				<Card variant="elevated">
					<CardHeader>
						<CardTitle>release notes</CardTitle>
						<CardDescription>Filled with a shadow, for content that floats above the page.</CardDescription>
					</CardHeader>
					<CardContent>
						<p>Use it sparingly: the outline card is the default.</p>
					</CardContent>
				</Card>
			</div>

			<div class="demo-section">
				<h4>interactive</h4>
				<div class="cluster">
					<Card interactive>
						<CardContent>
							<p>Hover over me! I'm interactive.</p>
						</CardContent>
					</Card>
					<Card variant="elevated" interactive>
						<CardContent>
							<p>An elevated card lifts on hover.</p>
						</CardContent>
					</Card>
				</div>
			</div>

			<div class="demo-section">
				<h4>minimal</h4>
				<Card>
					<CardContent>
						<p>A simple card with just content.</p>
					</CardContent>
				</Card>
			</div>
		</DemoContainer>
	);
}
