import { type JSX, splitProps, createSignal, createUniqueId, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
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

const HEADING_TAGS = { 2: "h2", 3: "h3", 4: "h4", 5: "h5", 6: "h6" } as const;

/**
 * A disclosure: the trigger is a button with `aria-expanded`/`aria-controls`, and the
 * content is a region labelled by the trigger. Closed content is not rendered.
 */
export function Collapsible(props: CollapsibleProps) {
	const [local] = splitProps(props, [
		"defaultOpen",
		"open",
		"onOpenChange",
		"children",
		"trigger",
		"headingLevel",
		"disabled",
	]);

	const [internalOpen, setInternalOpen] = createSignal(local.defaultOpen ?? false);
	const baseId = createUniqueId();
	const triggerId = `collapsible-trigger-${baseId}`;
	const contentId = `collapsible-content-${baseId}`;

	const isControlled = () => local.open !== undefined;
	const isOpen = () => (local.open !== undefined ? local.open : internalOpen());

	const toggle = () => {
		if (local.disabled) return;
		const next = !isOpen();
		if (!isControlled()) {
			setInternalOpen(next);
		}
		local.onOpenChange?.(next);
	};

	const triggerButton = (
		<button
			type="button"
			id={triggerId}
			class="collapsible-trigger"
			aria-expanded={isOpen()}
			aria-controls={contentId}
			disabled={local.disabled}
			onClick={toggle}
		>
			{local.trigger}
			<Chevron class="collapsible-chevron" expanded={isOpen()} aria-hidden="true" />
		</button>
	);

	return (
		<div class="collapsible">
			<Show when={local.headingLevel} keyed fallback={triggerButton}>
				{(level) => (
					<Dynamic component={HEADING_TAGS[level]} class="collapsible-heading">
						{triggerButton}
					</Dynamic>
				)}
			</Show>
			<div id={contentId} class="collapsible-content" role="region" aria-labelledby={triggerId} hidden={!isOpen()}>
				<Show when={isOpen()}>{local.children}</Show>
			</div>
		</div>
	);
}
