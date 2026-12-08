import { type JSX, splitProps, createSignal, createUniqueId, For, Show } from "solid-js";
import { Chevron } from "./chevron";

export type TimelineTone = "default" | "success" | "error" | "warning" | "info";
/** Alias of `TimelineTone`, kept from 0.1 */
export type TimelineItemVariant = TimelineTone;

export type TimelineItem = {
	id: string | number;
	/** Rendered in a tone-coloured ring in place of the dot */
	icon?: JSX.Element;
	title: string | JSX.Element;
	description?: string | JSX.Element;
	timestamp?: string | JSX.Element;
	/** Right-aligned beside the title (e.g. a relative time or an actor) */
	meta?: string | JSX.Element;
	tone?: TimelineTone;
	/** Alias of `tone`, kept from 0.1 */
	variant?: TimelineTone;
	/** Expandable body: the title becomes a disclosure button that shows it */
	children?: JSX.Element;
	/** Whether the body starts open. Default false */
	defaultExpanded?: boolean;
};

export type TimelineProps = {
	items: TimelineItem[];
} & JSX.HTMLAttributes<HTMLDivElement>;

const toneClasses: Record<TimelineTone, string> = {
	default: "",
	success: "timeline-item-success",
	error: "timeline-item-error",
	warning: "timeline-item-warning",
	info: "timeline-item-info",
};

function DefaultDot() {
	return <div class="timeline-dot" />;
}

function TimelineEntry(props: { item: TimelineItem }) {
	const [expanded, setExpanded] = createSignal(props.item.defaultExpanded ?? false);
	const bodyId = `timeline-body-${createUniqueId()}`;
	const tone = () => props.item.tone ?? props.item.variant ?? "default";
	const hasBody = () => props.item.children !== undefined;

	const title = () => (
		<Show when={hasBody()} fallback={<div class="timeline-title">{props.item.title}</div>}>
			<button
				type="button"
				class="timeline-title timeline-toggle"
				aria-expanded={expanded()}
				aria-controls={bodyId}
				onClick={() => setExpanded((prev) => !prev)}
			>
				<span>{props.item.title}</span>
				<Chevron class="timeline-chevron" expanded={expanded()} size="0.75em" aria-hidden="true" />
			</button>
		</Show>
	);

	return (
		<div role="listitem" class={`timeline-item vertical-connector-item ${toneClasses[tone()]}`.trim()}>
			<div class="timeline-indicator vertical-indicator">
				<Show when={props.item.icon} fallback={<DefaultDot />}>
					<span class="timeline-icon">{props.item.icon}</span>
				</Show>
			</div>
			<div class="vertical-connector" />
			<div class="timeline-content vertical-content">
				<div class="timeline-head">
					{title()}
					<Show when={props.item.meta}>
						<span class="timeline-meta">{props.item.meta}</span>
					</Show>
				</div>
				<Show when={props.item.description}>
					<div class="timeline-description">{props.item.description}</div>
				</Show>
				<Show when={props.item.timestamp}>
					<div class="timeline-timestamp">{props.item.timestamp}</div>
				</Show>
				<Show when={hasBody()}>
					<div id={bodyId} class="timeline-body" hidden={!expanded()}>
						{props.item.children}
					</div>
				</Show>
			</div>
		</div>
	);
}

/**
 * A vertical event list. Items take a `tone`, an optional `icon` and `meta`, and an
 * expandable `children` body, so it doubles as an event timeline (deploys, runs, audits).
 */
export function Timeline(props: TimelineProps) {
	const [local, rest] = splitProps(props, ["items", "class"]);

	const classes = () => {
		const parts = ["timeline"];
		if (local.class) parts.push(local.class);
		return parts.join(" ");
	};

	return (
		<div role="list" class={classes()} {...rest}>
			<For each={local.items}>{(item) => <TimelineEntry item={item} />}</For>
		</div>
	);
}
