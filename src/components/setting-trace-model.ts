type LayerBase = { scope: string; name: string; setBy?: string };

export type SettingLayerSet<T> = LayerBase & { kind: "set"; value: T };
export type SettingLayerInherit = LayerBase & { kind: "inherit" };
export type SettingLayer<T> = SettingLayerSet<T> | SettingLayerInherit;

/** Most general layer first; the base layer must be set so an effective value always exists. */
export type SettingLayers<T> = readonly [SettingLayerSet<T>, ...SettingLayer<T>[]];

export type SettingStatus = "source" | "overridden" | "inherits";

export type TraceRow<T> = { layer: SettingLayer<T>; status: SettingStatus };

export type Trace<T> = {
	effective: T;
	sourceIndex: number;
	source: SettingLayerSet<T>;
	rows: readonly TraceRow<T>[];
};

/** The source is the LAST set layer; an earlier set layer is overridden; an inherit layer inherits. */
export function traceOf<T>(layers: SettingLayers<T>): Trace<T> {
	const base: { index: number; layer: SettingLayerSet<T> } = { index: 0, layer: layers[0] };
	const source = layers.reduce<{ index: number; layer: SettingLayerSet<T> }>(
		(found, layer, index) => (layer.kind === "set" ? { index, layer } : found),
		base,
	);
	const statusOf = (layer: SettingLayer<T>, index: number): SettingStatus =>
		index === source.index ? "source" : layer.kind === "inherit" ? "inherits" : "overridden";
	return {
		effective: source.layer.value,
		sourceIndex: source.index,
		source: source.layer,
		rows: layers.map((layer, index) => ({ layer, status: statusOf(layer, index) })),
	};
}

export type TemplatePart = { text: string; token: string | null };

/** Splits "from {scope} · {name}" into literal and token parts, so a token can be styled on its own. */
export function templateParts(template: string, values: Readonly<Record<string, string>>): TemplatePart[] {
	return template
		.split(/(\{\w+\})/)
		.filter((piece) => piece !== "")
		.map((piece) => {
			const token = /^\{(\w+)\}$/.exec(piece)?.at(1);
			return token === undefined ? { text: piece, token: null } : { text: values[token] ?? piece, token };
		});
}
