import { For, Show, createMemo, omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Badge } from "./badge";
import { templateParts, traceOf, type SettingLayers, type SettingStatus } from "./setting-trace-model";

export type SettingTraceText = {
	scope: string;
	value: string;
	setBy: string;
	status: string;
	source: string;
	inherits: string;
	overridden: string;
	effective: string;
	/** Footer template; `{scope}` and `{name}` are replaced by the source layer's. */
	from: string;
};

export type SettingTraceProps<T> = {
	/** Title, and the table's accessible name. */
	label: string;
	/** Mono sub line, e.g. "deploy.approvals.required". */
	settingKey?: string;
	/** Most general layer first. The base layer MUST be set, so an effective value always exists. */
	layers: SettingLayers<T>;
	/** Value text; default String(value). */
	format?: (value: T) => string;
	text?: Partial<SettingTraceText>;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "children">;

const DEFAULT_TEXT: SettingTraceText = {
	scope: "Scope",
	value: "Value",
	setBy: "Set by",
	status: "Status",
	source: "source",
	inherits: "inherits",
	overridden: "overridden",
	effective: "Effective",
	from: "from {scope} · {name}",
};

type TraceRowView = {
	scope: string;
	name: string;
	setBy: string;
	value: string;
	status: SettingStatus;
};

export function SettingTrace<T>(props: SettingTraceProps<T>) {
	const rest = omit(props, "label", "settingKey", "layers", "format", "text", "class");
	const words = createMemo<SettingTraceText>(() => ({ ...DEFAULT_TEXT, ...props.text }));

	// Everything the rows render is computed here, in one tracked memo, so the row callbacks
	// only touch plain data (STRICT_READ_UNTRACKED) and server and client agree byte for byte.
	const view = createMemo(() => {
		const trace = traceOf(props.layers);
		const show = (value: T): string => props.format?.(value) ?? String(value);
		const rows: readonly TraceRowView[] = trace.rows.map(({ layer, status }) => ({
			scope: layer.scope,
			name: layer.name,
			setBy: layer.setBy ?? "",
			value: layer.kind === "set" ? show(layer.value) : "",
			status,
		}));
		return {
			rows,
			effective: show(trace.effective),
			from: templateParts(words().from, { scope: trace.source.scope, name: trace.source.name }),
		};
	});

	const statusCell = (status: SettingStatus) =>
		status === "source" ? (
			<Badge variant="accent" size="sm">
				{words().source}
			</Badge>
		) : status === "inherits" ? (
			<Badge size="sm">{words().inherits}</Badge>
		) : (
			<span class="setting-trace-overridden">{words().overridden}</span>
		);

	return (
		<div {...rest} class={["setting-trace", props.class]}>
			<div class="setting-trace-head">
				<div class="setting-trace-label">{props.label}</div>
				<Show when={props.settingKey}>
					<div class="setting-trace-key">{props.settingKey}</div>
				</Show>
			</div>
			<table class="setting-trace-table">
				<caption class="sr-only">{props.label}</caption>
				<thead>
					<tr>
						<th scope="col">{words().scope}</th>
						<th scope="col">{words().value}</th>
						<th scope="col" class="setting-trace-setby">
							{words().setBy}
						</th>
						<th scope="col">{words().status}</th>
					</tr>
				</thead>
				<tbody>
					<For each={view().rows}>
						{(row) => (
							<tr class={["setting-trace-row", `setting-trace-row-${row.status}`]} data-status={row.status}>
								<th scope="row">
									<span class="setting-trace-scope">{row.scope}</span>
									{row.name}
								</th>
								<td class="setting-trace-value">
									{row.status === "inherits" ? <span aria-hidden="true">—</span> : row.value}
								</td>
								<td class="setting-trace-setby">{row.setBy}</td>
								<td class="setting-trace-status">{statusCell(row.status)}</td>
							</tr>
						)}
					</For>
				</tbody>
				<tfoot>
					<tr class="setting-trace-total">
						<th scope="row">{words().effective}</th>
						<td class="setting-trace-value">{view().effective}</td>
						<td class="setting-trace-setby">
							<For each={view().from}>
								{(part) => (
									<span class={part.token === "scope" ? "setting-trace-from-scope" : undefined}>{part.text}</span>
								)}
							</For>
						</td>
						<td />
					</tr>
				</tfoot>
			</table>
		</div>
	);
}
