import { type JSX, splitProps, createSignal, createUniqueId, Show } from "solid-js";
import { Chevron } from "./chevron";

export type CollapsibleProps = {
	defaultOpen?: boolean;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	children: JSX.Element;
	trigger: JSX.Element | string;
};

/**
 * A disclosure: the trigger is a button with `aria-expanded`/`aria-controls`, and the
 * content is a region labelled by the trigger. Closed content is not rendered.
 */
export function Collapsible(props: CollapsibleProps) {
	const [local] = splitProps(props, ["defaultOpen", "open", "onOpenChange", "children", "trigger"]);

	const [internalOpen, setInternalOpen] = createSignal(local.defaultOpen ?? false);
	const baseId = createUniqueId();
	const triggerId = `collapsible-trigger-${baseId}`;
	const contentId = `collapsible-content-${baseId}`;

	const isControlled = () => local.open !== undefined;
	const isOpen = () => (local.open !== undefined ? local.open : internalOpen());

	const toggle = () => {
		const next = !isOpen();
		if (!isControlled()) {
			setInternalOpen(next);
		}
		local.onOpenChange?.(next);
	};

	return (
		<div class="collapsible">
			<button
				type="button"
				id={triggerId}
				class="collapsible-trigger"
				aria-expanded={isOpen()}
				aria-controls={contentId}
				onClick={toggle}
			>
				{local.trigger}
				<Chevron class="collapsible-chevron" expanded={isOpen()} aria-hidden="true" />
			</button>
			<div id={contentId} class="collapsible-content" role="region" aria-labelledby={triggerId} hidden={!isOpen()}>
				<Show when={isOpen()}>{local.children}</Show>
			</div>
		</div>
	);
}
