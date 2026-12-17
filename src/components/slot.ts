import { children, createRoot, getOwner, runWithOwner, type ChildrenReturn } from "solid-js";
import type { JSX } from "@solidjs/web";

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
	// Own owner scope, created up front: a lazily created `children` memo under the component's
	// own owner lands at a position that depends on read order, and SSR vs hydration read order
	// differs (RUN_WITH_ANCESTOR_OWNER — hydration ids shift). A dedicated root makes the memo's
	// position deterministic; the root is disposed with the component that called slot().
	const scope = createRoot(() => getOwner());
	let resolved: ChildrenReturn | undefined;
	// Created under the component's owner so the memo outlives the branch that first asked for it.
	// (2.0's runWithOwner returns T — never undefined — so there is no unowned fallback any more.)
	const resolve = (): ChildrenReturn => (resolved ??= runWithOwner(scope, () => children(read)));
	const accessor = () => resolve()();
	const toArray = () => resolve().toArray();
	const filled = () => toArray().some(isPresent);
	return Object.assign(accessor, { toArray, filled });
}
