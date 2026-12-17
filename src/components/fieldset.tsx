import { Show, omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Badge } from "./badge";
import { slot } from "./slot";

export type FieldsetProps = {
	/** Sits on the top border. */
	legend: JSX.Element;
	/** Quiet note beside the legend, e.g. "optional". */
	description?: JSX.Element;
	/** A count beside the legend, as a small Badge: the same count look as SegmentedControl. */
	count?: number;
	/** Accent border, for the section that currently needs attention. */
	highlighted?: boolean;
	children?: JSX.Element;
} & JSX.FieldsetHTMLAttributes<HTMLFieldSetElement>;

/** The floating-legend section: the label sits on the border, so a settings page needs no headings. */
export function Fieldset(props: FieldsetProps) {
	const rest = omit(props, "legend", "description", "count", "highlighted", "children", "class");
	const description = slot(() => props.description);

	return (
		<fieldset class={["fieldset", props.highlighted && "fieldset-highlighted", props.class]} {...rest}>
			<legend class="fieldset-legend">
				{props.legend}
				<Show when={props.count !== undefined}>
					<Badge size="sm" class="fieldset-count">
						{props.count}
					</Badge>
				</Show>
				<Show when={description.filled()}>
					<small class="fieldset-note">{description()}</small>
				</Show>
			</legend>
			<div class="fieldset-body">{props.children}</div>
		</fieldset>
	);
}
