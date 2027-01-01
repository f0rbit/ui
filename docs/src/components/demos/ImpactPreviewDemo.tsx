import { Badge, Button, IconArrowRight, ImpactPreview, type ImpactMember } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const member = (name: string, role: string): ImpactMember => ({ id: name.toLowerCase().replaceAll(" ", "-"), name, role });

const gaining = [
	"Aiko Tanaka",
	"Ben Carter",
	"Chloé Martin",
	"Dev Patel",
	"Elif Yılmaz",
	"Felix Braun",
	"Grace Liu",
	"Hugo Lambert",
	"Inès Costa",
].map((name) => member(name, "developer"));

const keeping = ["Priya Raman", "Jonas Weber", "Mateo Silva", "Noah Kim", "Lena Ortiz", "Sam Okafor"].map((name) =>
	member(name, "developer"),
);

const losing: ImpactMember[] = [
	{ id: "kai-brennan", name: "Kai Brennan", detail: "2 open review requests will be unassigned", role: "guest" },
];

/** The from and to pills and the buttons are the page's composition; the component is the middle. */
export function ImpactPreviewDemo() {
	return (
		<DemoContainer title="ImpactPreview">
			<div class="demo-section" id="impact-preview-demo">
				<h4>access diff</h4>
				<p class="demo-hint">
					The person who loses access is always listed. The first four gaining access are shown, the rest and the unchanged
					group fold.
				</p>
				<div class="stack">
					<div class="row">
						<Badge>Platform team + 1 guest</Badge>
						<IconArrowRight size="1em" />
						<Badge variant="accent">Engineering</Badge>
					</div>
					<ImpactPreview
						label="access · billing-api"
						removed={losing}
						added={gaining}
						unchanged={keeping}
						unchangedSummary="Platform team"
					/>
					<div class="row row-end">
						<Button variant="secondary" size="sm">
							Cancel
						</Button>
						<Button variant="primary" size="sm">
							Apply change
						</Button>
					</div>
				</div>
			</div>

			<div class="demo-section" id="impact-preview-small">
				<h4>nothing to fold</h4>
				<p class="demo-hint">With few people there are no fold rows, and a group with nobody is left out of the header.</p>
				<ImpactPreview
					label="access · docs"
					removed={[]}
					added={[member("Aiko Tanaka", "viewer"), member("Ben Carter", "viewer")]}
					unchanged={[]}
				/>
			</div>
		</DemoContainer>
	);
}

export default ImpactPreviewDemo;
