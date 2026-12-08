import { type JSX, Show, splitProps } from "solid-js";

export type FieldsetProps = {
	/** Sits on the top border. */
	legend: JSX.Element;
	/** Quiet note beside the legend, e.g. "2 active". */
	description?: JSX.Element;
	/** Accent border, for the section that currently needs attention. */
	highlighted?: boolean;
	children?: JSX.Element;
} & JSX.FieldsetHTMLAttributes<HTMLFieldSetElement>;

/** The floating-legend section: the label sits on the border, so a settings page needs no headings. */
export function Fieldset(props: FieldsetProps) {
	const [local, rest] = splitProps(props, ["legend", "description", "highlighted", "children", "class"]);
	const classes = () => `fieldset ${local.highlighted ? "fieldset-highlighted" : ""} ${local.class ?? ""}`.trim();

	return (
		<fieldset class={classes()} {...rest}>
			<legend class="fieldset-legend">
				{local.legend}
				<Show when={local.description}>
					<small class="fieldset-note">{local.description}</small>
				</Show>
			</legend>
			<div class="fieldset-body">{local.children}</div>
		</fieldset>
	);
}
