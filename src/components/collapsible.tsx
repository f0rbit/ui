import { createSignal, createUniqueId, Show, untrack } from "solid-js";
import { dynamic, type JSX } from "@solidjs/web";
import { ariaBool } from "./aria";
import { Chevron } from "./chevron";

export type CollapsibleHeadingLevel = 2 | 3 | 4 | 5 | 6;

export type CollapsibleProps = {
	defaultOpen?: boolean;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	children: JSX.Element;
	trigger: JSX.Element | string;
	/** Wrap the trigger in an `<h2>`–`<h6>` heading (APG disclosure markup). Default: no heading */
	headingLevel?: CollapsibleHeadingLevel;
	disabled?: boolean;
};

const headingTags = { 2: "h2", 3: "h3", 4: "h4", 5: "h5", 6: "h6" } as const;

/**
 * A disclosure: the trigger is a button with `aria-expanded`/`aria-controls`, and the
 * content is a region labelled by the trigger. Closed content is not rendered.
 */
export function Collapsible(props: CollapsibleProps) {
	const [internalOpen, setInternalOpen] = createSignal(untrack(() => props.defaultOpen) ?? false);
	const baseId = createUniqueId();
	const triggerId = `collapsible-trigger-${baseId}`;
	const contentId = `collapsible-content-${baseId}`;
	const Heading = dynamic(() => headingTags[props.headingLevel ?? 2]);

	const isControlled = () => props.open !== undefined;
	const isOpen = () => (props.open !== undefined ? props.open : internalOpen());

	const toggle = () => {
		if (props.disabled) return;
		const next = !isOpen();
		if (!isControlled()) {
			setInternalOpen(next);
		}
		props.onOpenChange?.(next);
	};

	const triggerButton = (
		<button
			type="button"
			id={triggerId}
			class="collapsible-trigger"
			aria-expanded={ariaBool(isOpen())}
			aria-controls={contentId}
			disabled={props.disabled}
			onClick={toggle}
		>
			{props.trigger}
			<Chevron class="collapsible-chevron" expanded={isOpen()} aria-hidden="true" />
		</button>
	);

	return (
		<div class="collapsible">
			<Show when={props.headingLevel} fallback={triggerButton}>
				<Heading class="collapsible-heading">{triggerButton}</Heading>
			</Show>
			<div id={contentId} class="collapsible-content" role="region" aria-labelledby={triggerId} hidden={!isOpen()}>
				<Show when={isOpen()}>{props.children}</Show>
			</div>
		</div>
	);
}
