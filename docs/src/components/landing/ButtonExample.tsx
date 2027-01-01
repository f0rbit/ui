import { createSignal } from "solid-js";
import { Button, type ButtonVariant } from "@f0rbit/ui";

const variants: readonly ButtonVariant[] = ["primary", "secondary", "ghost"];

const markup = (variant: ButtonVariant) =>
	`import { Button } from "@f0rbit/ui"\n\n<Button variant="${variant}">Save draft</Button>`;

export default function ButtonExample() {
	const [variant, setVariant] = createSignal<ButtonVariant>("secondary");
	const [saved, setSaved] = createSignal(false);

	const choose = (next: ButtonVariant) => {
		setVariant(next);
		setSaved(false);
	};

	return (
		<div class="button-example">
			<div class="button-example-pane">
				<div class="button-example-line" role="group" aria-label="Button variant">
					{variants.map((name) => (
						<Button variant="ghost" size="sm" pressed={variant() === name} onClick={() => choose(name)}>
							{name}
						</Button>
					))}
				</div>
				<div class="button-example-stage">
					<Button variant={variant()} size="sm" onClick={() => setSaved(true)}>
						{saved() ? "Draft saved" : "Save draft"}
					</Button>
				</div>
			</div>
			<div class="button-example-pane">
				<b>JSX</b>
				<pre>
					<code>{markup(variant())}</code>
				</pre>
				<small>Change the variant to update both the button and its markup.</small>
			</div>
		</div>
	);
}
