import { For, Show, createMemo, createUniqueId, omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Avatar } from "./avatar";
import { Badge } from "./badge";
import { IconMoon } from "./icon";
import {
	fillTemplate,
	firstFit,
	formatHours,
	joinList,
	laneAt,
	sharedWindows,
	totalDuration,
	workingHours,
	type OverlapBusy,
	type OverlapLane,
} from "./overlap-model";
import { slot } from "./slot";
import {
	axisPercent,
	clockTicks,
	formatClock,
	spanPercent,
	type AxisTick,
	type ClockStepMinutes,
	type TimeRange,
} from "./time-axis";
import { TimeAxis } from "./time-axis-view";

export type { OverlapBusy, OverlapLane } from "./overlap-model";

export type OverlapFinderText = {
	/** Legend labels. */
	working: string;
	busy: string;
	free: string;
	/** The eyebrow above the optional lanes. */
	optional: string;
	/** The badge: "{d} shared" ("2h shared"). */
	shared: string;
	none: string;
	/** Left axis cell: "{axis} · local at {time}", and its form with no proposal. */
	axisCaption: string;
	axisCaptionNone: string;
	/** Screen-reader summary sentences. */
	summaryShared: string;
	summaryNone: string;
	summaryProposal: string;
	/** Per-lane screen-reader sentences. */
	laneOptional: string;
	laneWorking: string;
	laneNotWorking: string;
	laneBusy: string;
	laneBusyUnlabeled: string;
	stateFree: string;
	stateBusy: string;
	stateOff: string;
};

export type OverlapFinderProps = {
	/** Title and accessible name of the group. */
	label: string;
	/** Sub line under the title ("45 min · Tue 12 Jan 2027 · 3 required, 1 optional"). */
	description?: string;
	lanes: readonly OverlapLane[];
	/** The visible window, e.g. 06:00–24:00 UTC. Everything is clipped to it. */
	range: TimeRange;
	/** Meeting length in ms; sizes the default proposal. */
	duration: number;
	/** The proposed slot. `null` = none; `undefined` = use `defaultProposal`. Display-only: nothing edits it. */
	proposal?: TimeRange | null;
	/** Used while `proposal` is undefined; `undefined` = the first shared window that fits `duration`. */
	defaultProposal?: TimeRange | null;
	/** Hours between axis ticks (default 180). */
	tickStep?: ClockStepMinutes;
	/** UTC offset of the axis clock in minutes, and its name (default 0 / "UTC"). */
	axisOffsetMinutes?: number;
	axisLabel?: string;
	/** BCP 47 tag for the weekday names of day shifts. Always formatted in UTC so SSR and hydration agree. */
	locale?: string;
	text?: Partial<OverlapFinderText>;
	/** Footer, right side ("Other slots", "Propose 14:30 UTC"). */
	actions?: JSX.Element;
	/** ClassValue, not string: the prop is forwarded into this component's own class array. */
	class?: JSX.ClassValue;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "children">;

const DEFAULT_TEXT: OverlapFinderText = {
	working: "working",
	busy: "busy",
	free: "everyone free",
	optional: "optional",
	shared: "{d} shared",
	none: "No shared time",
	axisCaption: "{axis} · local at {time}",
	axisCaptionNone: "{axis}",
	summaryShared: "Everyone required is free {windows}.",
	summaryNone: "No time is shared by everyone required.",
	summaryProposal: "Proposed {range}.",
	laneOptional: "Optional.",
	laneWorking: "Working {ranges}.",
	laneNotWorking: "Not working in this window.",
	laneBusy: "Busy {range}: {label}.",
	laneBusyUnlabeled: "Busy {range}.",
	stateFree: "Free at the proposed time.",
	stateBusy: "Busy at the proposed time.",
	stateOff: "Outside working hours at the proposed time.",
};

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
/** Axis labels this close (in hours) to the proposal's midpoint hide, wide and narrow. */
const NEAR_WIDE = 1.6;
const NEAR_NARROW = 3.5;
/** In-bar local-hour labels this close (in hours) to the midpoint are omitted. */
const NEAR_LOCAL = 1;
/** A local-hour label is omitted when its centre is within this many hours of a busy span (about half its width). */
const BUSY_CLEARANCE = 0.25;

type Seg = { style: string; title?: string };

type LaneView = {
	id: string;
	first: string;
	last: string;
	name: string;
	src: string | undefined;
	place: string;
	local: string;
	day: string;
	state: string;
	working: Seg[];
	busy: Seg[];
	labels: { style: string; text: string }[];
	marker: { style: string; off: boolean } | null;
	sr: string;
};

type View = {
	required: LaneView[];
	optional: LaneView[];
	text: OverlapFinderText;
	ticks: AxisTick[];
	bands: Seg[];
	proposal: { style: string; pill: string } | null;
	/** Proposal midpoint on the axis, in percent; `null` without a proposal. */
	mid: number | null;
	/** One hour as a percent of the range. */
	hour: number;
	badge: { text: string; none: boolean };
	caption: string;
	summary: string;
};

const segStyle = (seg: { start: number; size: number }): string =>
	`--time-axis-at: ${String(seg.start)}%; --overlap-size: ${String(seg.size)}%`;

const segsOf = (ranges: readonly TimeRange[], range: TimeRange): Seg[] =>
	ranges.flatMap((item) => {
		const seg = spanPercent(item, range);
		return seg === null ? [] : [{ style: segStyle(seg) }];
	});

const busySegs = (busy: readonly OverlapBusy[], range: TimeRange): Seg[] =>
	busy.flatMap((item) => {
		const seg = spanPercent([item.start, item.end], range);
		return seg === null ? [] : [{ style: segStyle(seg), title: item.label }];
	});

/** The name splits on its last space; a single word is never cut. */
const splitName = (name: string): { first: string; last: string } => {
	const at = name.lastIndexOf(" ");
	return at === -1 ? { first: name, last: "" } : { first: name.slice(0, at), last: name.slice(at + 1) };
};

/** One lane row from plain, already-derived data: the person cell, the bar and the hidden reading. */
const renderLane = (lane: LaneView) => (
	<li class="overlap-lane" data-lane={lane.id} data-state={lane.state}>
		<div class="overlap-person">
			<Avatar name={lane.name} src={lane.src} aria-hidden="true" />
			<span class="overlap-who">
				<span class="overlap-name">
					<span class="overlap-first">{lane.first}</span>
					<Show when={lane.last !== ""}>
						<span class="overlap-last">{` ${lane.last}`}</span>
					</Show>
				</span>
				<span class="overlap-meta">
					<Show when={lane.place !== ""}>
						<span class="overlap-place">{`${lane.place} · `}</span>
					</Show>
					<b>{lane.local}</b>
					<Show when={lane.day !== ""}>
						<span class="overlap-day">{lane.day}</span>
					</Show>
				</span>
			</span>
		</div>
		<div class="overlap-cell" aria-hidden="true">
			<div class="overlap-bar">
				<For each={lane.working}>{(seg) => <i class="overlap-seg overlap-work" style={seg.style} />}</For>
				<For each={lane.busy}>
					{(seg) => <i class="overlap-seg overlap-busy" style={seg.style} title={seg.title} />}
				</For>
				<For each={lane.labels}>
					{(label) => (
						<span class="overlap-local" style={label.style}>
							{label.text}
						</span>
					)}
				</For>
			</div>
			<Show when={lane.marker !== null}>
				<span class="overlap-marker" style={lane.marker?.style}>
					<Show when={lane.marker?.off === true}>
						<IconMoon size={12} />
					</Show>
				</span>
			</Show>
		</div>
		<span class="sr-only">{lane.sr}</span>
	</li>
);

export function OverlapFinder(props: OverlapFinderProps) {
	const rest = omit(
		props,
		"label",
		"description",
		"lanes",
		"range",
		"duration",
		"proposal",
		"defaultProposal",
		"tickStep",
		"axisOffsetMinutes",
		"axisLabel",
		"locale",
		"text",
		"actions",
		"class",
	);
	const titleId = createUniqueId();
	const actions = slot(() => props.actions);

	// Everything the rows render is computed here, in one tracked memo, so the row callbacks only
	// touch plain data (STRICT_READ_UNTRACKED) and server and client agree byte for byte.
	const view = createMemo<View>(() => {
		const range = props.range;
		const axisOffset = props.axisOffsetMinutes ?? 0;
		const axisLabel = props.axisLabel ?? "UTC";
		const text: OverlapFinderText = { ...DEFAULT_TEXT, ...props.text };
		// A range ending at local midnight reads 24:00, matching the axis' "24" tick (never "09:00–00:00").
		const clockEnd = (at: number): string => {
			const endClock = formatClock(at, axisOffset);
			return endClock === "00:00" ? "24:00" : endClock;
		};
		const clock = (slot_range: TimeRange): string =>
			`${formatClock(slot_range[0], axisOffset)}–${clockEnd(slot_range[1])}`;

		const shared = sharedWindows(props.lanes, range);
		const chosen = props.proposal !== undefined ? props.proposal : props.defaultProposal;
		const proposal = chosen !== undefined ? chosen : firstFit(shared, props.duration);
		const reference: TimeRange = proposal ?? [range[0], range[0]];
		const hour = (MS_PER_HOUR / (range[1] - range[0])) * 100;
		const mid = proposal === null ? null : axisPercent((proposal[0] + proposal[1]) / 2, range);
		const ticks = clockTicks(range, props.tickStep ?? 180, axisOffset);
		const weekday = new Intl.DateTimeFormat(props.locale ?? "en-US", { weekday: "short", timeZone: "UTC" });
		const proposalSeg = proposal === null ? null : spanPercent(proposal, range);

		const labelTicks = ticks.filter(
			(tick) => tick.edge === null && (mid === null || Math.abs(tick.percent - mid) >= NEAR_LOCAL * hour),
		);

		const laneView = (lane: OverlapLane): LaneView => {
			const reading = laneAt(lane, reference, axisOffset);
			const name = splitName(lane.name);
			const working = workingHours(lane, range);
			const busy = lane.busy ?? [];
			const state = {
				free: text.stateFree,
				busy: text.stateBusy,
				off: text.stateOff,
			}[reading.state];
			return {
				id: lane.id,
				first: name.first,
				last: name.last,
				name: lane.name,
				src: lane.avatarSrc,
				place: lane.place ?? "",
				local: reading.local,
				day: reading.shift === 0 ? "" : weekday.format(reference[0] + lane.offsetMinutes * MS_PER_MINUTE),
				state: reading.state,
				working: segsOf(working, range),
				busy: busySegs(busy, range),
				labels: labelTicks
					.filter(
						(tick) =>
							!busy.some((item) => {
								const seg = spanPercent([item.start, item.end], range);
								return (
									seg !== null &&
									tick.percent >= seg.start - BUSY_CLEARANCE * hour &&
									tick.percent <= seg.start + seg.size + BUSY_CLEARANCE * hour
								);
							}),
					)
					.map((tick) => ({
						style: `--time-axis-at: ${String(tick.percent)}%`,
						text: formatClock(tick.at, lane.offsetMinutes).replace(/:00$/, ""),
					})),
				marker:
					proposalSeg === null || reading.state === "free"
						? null
						: { style: segStyle(proposalSeg), off: reading.state === "off" },
				sr: [
					lane.optional === true ? text.laneOptional : "",
					working.length === 0
						? text.laneNotWorking
						: fillTemplate(text.laneWorking, { ranges: `${joinList(working.map(clock))} ${axisLabel}` }),
					...busy.map((item) =>
						fillTemplate(item.label === undefined ? text.laneBusyUnlabeled : text.laneBusy, {
							range: clock([item.start, item.end]),
							label: item.label ?? "",
						}),
					),
					proposal === null ? "" : state,
				]
					.filter(Boolean)
					.join(" "),
			};
		};

		const views = props.lanes.map((lane) => ({ lane, view: laneView(lane) }));
		const total = totalDuration(shared);
		return {
			required: views.filter((item) => item.lane.optional !== true).map((item) => item.view),
			optional: views.filter((item) => item.lane.optional === true).map((item) => item.view),
			text,
			ticks,
			bands: segsOf(shared, range),
			proposal:
				proposal === null || proposalSeg === null ? null : { style: segStyle(proposalSeg), pill: clock(proposal) },
			mid,
			hour,
			badge:
				total > 0
					? { text: fillTemplate(text.shared, { d: formatHours(total) }), none: false }
					: { text: text.none, none: true },
			caption:
				proposal === null
					? fillTemplate(text.axisCaptionNone, { axis: axisLabel })
					: fillTemplate(text.axisCaption, { axis: axisLabel, time: formatClock(proposal[0], axisOffset) }),
			summary: [
				shared.length === 0
					? text.summaryNone
					: fillTemplate(text.summaryShared, { windows: `${joinList(shared.map(clock))} ${axisLabel}` }),
				proposal === null ? "" : fillTemplate(text.summaryProposal, { range: `${clock(proposal)} ${axisLabel}` }),
			]
				.filter(Boolean)
				.join(" "),
		};
	});

	const nearMid = (tick: AxisTick, hours: number): boolean => {
		const current = view();
		return current.mid !== null && Math.abs(tick.percent - current.mid) < hours * current.hour;
	};

	return (
		<div {...rest} class={["overlap-finder", props.class]} role="group" aria-labelledby={titleId}>
			<div class="overlap-head">
				<div class="overlap-heading">
					<div class="overlap-title" id={titleId}>
						{props.label}
					</div>
					<Show when={props.description !== undefined}>
						<div class="overlap-sub">{props.description}</div>
					</Show>
				</div>
				<Badge variant={view().badge.none ? "warning" : "success"} dot={!view().badge.none}>
					{view().badge.text}
				</Badge>
			</div>
			<p class="sr-only">{view().summary}</p>
			<div class="overlap-body" style={`--overlap-required: ${String(view().required.length)}`}>
				<div class="overlap-axis-row">
					<div class="overlap-caption">{view().caption}</div>
					<div class="overlap-axis-cell" aria-hidden="true">
						<div class="overlap-axis overlap-axis-wide">
							<TimeAxis ticks={view().ticks} hide={(tick) => nearMid(tick, NEAR_WIDE)} />
						</div>
						<div class="overlap-axis overlap-axis-narrow">
							<TimeAxis ticks={view().ticks} hide={(tick) => nearMid(tick, NEAR_NARROW)} />
						</div>
					</div>
				</div>
				<ul class="overlap-lanes">
					<For each={view().required}>{(lane) => renderLane(lane)}</For>
				</ul>
				<Show when={view().optional.length > 0}>
					<div class="overlap-divider" aria-hidden="true">
						<span class="overlap-divider-label">{view().text.optional}</span>
						<span class="overlap-divider-line" />
					</div>
					<ul class="overlap-lanes">
						<For each={view().optional}>{(lane) => renderLane(lane)}</For>
					</ul>
				</Show>
				<div class="overlap-overlay" aria-hidden="true">
					<For each={view().bands}>{(seg) => <i class="overlap-band" style={seg.style} />}</For>
					<Show when={view().proposal !== null}>
						<div class="overlap-proposal" style={view().proposal?.style}>
							<span class="overlap-proposal-label">{view().proposal?.pill}</span>
						</div>
					</Show>
				</div>
			</div>
			<div class="overlap-foot">
				<div class="overlap-legend" aria-hidden="true">
					<span>
						<i class="overlap-key overlap-key-work" />
						{view().text.working}
					</span>
					<span>
						<i class="overlap-key overlap-key-busy" />
						{view().text.busy}
					</span>
					<span>
						<i class="overlap-key overlap-key-shared" />
						{view().text.free}
					</span>
				</div>
				<Show when={actions.filled()}>
					<div class="overlap-actions">{actions()}</div>
				</Show>
			</div>
		</div>
	);
}
