import { type ChildrenReturn, type JSX, children, getOwner, runWithOwner } from "solid-js";

/** Nothing renderable: null, undefined, booleans or the empty string. */
export const isPresent = (node: unknown) =>
	node !== null && node !== undefined && node !== false && node !== true && node !== "";

export type Slot = ChildrenReturn & {
	/** True when the slot resolves to something renderable. */
	filled: () => boolean;
};

/**
 * Resolve a JSX prop exactly once, and only when it is first used. Every read of a JSX prop runs
 * the caller's JSX again — in a hydrating island the extra copy claims (or skips) a hydration key,
 * so reading a slot in both a `<Show when>` and its body breaks hydration. Read the slot through
 * this instead: call it to render, `filled()` to test it.
 *
 * Resolution is lazy: a slot whose branch never renders (a Step's `icon` once it is completed, a
 * Section's `empty` while it has a body) is never built. Building it would spend a hydration key on
 * the server for markup the client never finds. So only touch a slot — `filled()` included — in the
 * branch that renders it.
 */
export function slot(read: () => JSX.Element): Slot {
	const owner = getOwner();
	let resolved: ChildrenReturn | undefined;
	// Created under the component's owner so the memo outlives the branch that first asked for it.
	const resolve = (): ChildrenReturn => (resolved ??= runWithOwner(owner, () => children(read)) ?? children(read));
	const accessor = () => resolve()();
	const toArray = () => resolve().toArray();
	const filled = () => toArray().some(isPresent);
	return Object.assign(accessor, { toArray, filled });
}
