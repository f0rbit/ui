import { type ChildrenReturn, type JSX, children } from "solid-js";

/** Nothing renderable: null, undefined, booleans or the empty string. */
export const isPresent = (node: unknown) =>
	node !== null && node !== undefined && node !== false && node !== true && node !== "";

export type Slot = ChildrenReturn & {
	/** True when the slot resolves to something renderable. */
	filled: () => boolean;
};

/**
 * Resolve a JSX prop exactly once. Every read of a JSX prop runs the caller's JSX again — in a
 * hydrating island the extra copy claims (or skips) a hydration key, so reading a slot in both a
 * `<Show when>` and its body breaks hydration. Read the slot through this instead: call it to
 * render, `filled()` to test it.
 */
export function slot(read: () => JSX.Element): Slot {
	const resolved = children(read);
	const filled = () => resolved.toArray().some(isPresent);
	return Object.assign(resolved, { filled });
}
