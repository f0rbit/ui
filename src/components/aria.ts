/**
 * `@solidjs/web` types boolean-ish aria attributes as `"true" | "false"` and a
 * boolean `false` *removes* the attribute, so every aria binding needs an
 * explicit string. `String(value)` widens to `string` and fails that type.
 */
export function ariaBool(value: boolean): "true" | "false" {
	return value ? "true" : "false";
}
