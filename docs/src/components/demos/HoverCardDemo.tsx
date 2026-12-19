import { createSignal } from "solid-js";
import { Avatar, Button, HoverCard, Modal, ModalBody } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

// The mention look is the consumer's: HoverCard styles nothing on the trigger.
const mentionCss = `
.hc-mention { color: var(--accent); font-weight: 600; text-decoration: underline dotted; text-underline-offset: 3px; }
.hover-card[data-open] .hc-mention { text-decoration-style: solid; background: var(--primary-tint-hover); border-radius: var(--radius-sm); box-shadow: 0 0 0 2px var(--primary-tint-hover); }
`;

const transformedStyle = {
	"container-type": "inline-size",
	transform: "translateZ(0)",
	border: "1px dashed var(--border)",
	"border-radius": "var(--radius-lg)",
	padding: "var(--space-sm)",
	overflow: "hidden",
} as const;

type Person = { slug: string; name: string; role: string; time: string; place: string };

const priya: Person = { slug: "priya", name: "Priya Raman", role: "Platform lead", time: "14:12", place: "London" };
const jonas: Person = { slug: "jonas", name: "Jonas Weber", role: "SRE", time: "15:12", place: "Berlin" };

const line = (person: Person) => (
	<>
		<Avatar name={person.name} size="sm" />
		<b class="hover-card-strong">{person.name}</b>
		<span>{person.role}</span>
		<span class="hover-card-sep" aria-hidden="true">·</span>
		<span class="hover-card-mono">{person.time}</span>
		<span>{person.place}</span>
	</>
);

function Mention(props: { person: Person; id: string }) {
	return (
		<HoverCard id={props.id} content={line(props.person)}>
			<a class="hc-mention" href={`#hc-target-${props.person.slug}`}>
				@{props.person.slug}
			</a>
		</HoverCard>
	);
}

export function HoverCardDemo() {
	const [modalOpen, setModalOpen] = createSignal(false);

	return (
		<DemoContainer title="HoverCard">
			<style>{mentionCss}</style>
			<div class="demo-section" id="hover-card-demo">
				<h4>mentions</h4>
				<p class="demo-hint">
					Hover a mention (or Tab to it) for a one-line peek. On a touchscreen the first tap opens the card and the
					second follows the link.
				</p>
				<div style={{ display: "flex", "flex-direction": "column", gap: "3.5rem" }}>
					<span>
						<Mention id="hc-priya" person={priya} /> approved <code>#482</code> to production
					</span>
					<span>
						<Mention id="hc-jonas" person={jonas} /> started a rollout of <code>billing-api</code>
					</span>
				</div>
				<ul>
					<li id="hc-target-priya">Priya Raman's profile</li>
					<li id="hc-target-jonas">Jonas Weber's profile</li>
				</ul>
			</div>

			<div class="demo-section" id="hover-card-modal-demo">
				<h4>inside a Modal</h4>
				<div class="cluster">
					<Button variant="secondary" onClick={() => setModalOpen(true)}>open mention modal</Button>
				</div>
				<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
					<ModalBody>
						<p>
							Reviewed by <Mention id="hc-modal" person={priya} />. Escape closes the card first, then the modal.
						</p>
					</ModalBody>
				</Modal>
			</div>

			<div class="demo-section" id="hover-card-transform-demo">
				<h4>escapes a transformed ancestor</h4>
				<div style={{ ...transformedStyle }}>
					<Mention id="hc-transform" person={priya} /> is on call this week.
				</div>
			</div>
		</DemoContainer>
	);
}

export default HoverCardDemo;
