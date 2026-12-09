import { type JSX, Show, splitProps } from "solid-js";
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
	const [local, rest] = splitProps(props, ["legend", "description", "count", "highlighted", "children", "class"]);
	const description = slot(() => local.description);
	const classes = () => `fieldset ${local.highlighted ? "fieldset-highlighted" : ""} ${local.class ?? ""}`.trim();

	return (
		<fieldset class={classes()} {...rest}>
			<legend class="fieldset-legend">
				{local.legend}
				<Show when={local.count !== undefined}>
					<Badge size="sm" class="fieldset-count">
						{local.count}
					</Badge>
				</Show>
				<Show when={description.filled()}>
					<small class="fieldset-note">{description()}</small>
				</Show>
			</legend>
			<div class="fieldset-body">{local.children}</div>
		</fieldset>
	);
}
