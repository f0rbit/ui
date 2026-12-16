/**
 * The stable test facade for Solid components: render/cleanup/queries over
 * @solidjs/testing-library, plus a `fireEvent` that flushes Solid's staged
 * writes after every dispatch.
 *
 * Solid 2 timing rules every consumer of this facade must respect:
 * - Reads lag writes: `setX(v); x()` returns the previous value until a
 *   flush. `fireEvent.*` flushes for you; after a DIRECT setter call get
 *   `flush()` before asserting.
 * - A write that nets to the committed value within one frame does NOT
 *   re-run effects. Tests that toggle state need a `flush()` between steps
 *   (e.g. open, flush, assert, close, flush, assert).
 * - Owner-less primitives in test bodies go inside `createRoot`; writes
 *   inside that root are owned-scope writes — create the signal with
 *   `{ ownedWrite: true }` there, or write from a handler.
 * - `flush()` drains until no scheduled work remains: the core already
 *   loops staged continuations, and the extra passes cover work queued from
 *   effect callbacks (onSettled registration during the drain). Work a
 *   component defers via `queueMicrotask` lands in a later microtask —
 *   `await waitFor(...)` for those.
 */
import { createRoot, DEV, flush as drainOnce } from "solid-js";
import { allowDiagnostic } from "./setup";
import {
	cleanup,
	fireEvent as dispatchEvent,
	render as renderSolid,
	screen,
	waitFor,
	within,
} from "@solidjs/testing-library";

// @solidjs/testing-library's .d.ts exports no option/result types, so derive
// them from its render signature.
export type Ui = Parameters<typeof renderSolid>[0];
export type Options = NonNullable<Parameters<typeof renderSolid>[1]>;
export type Result = ReturnType<typeof renderSolid>;

export { allowDiagnostic, cleanup, createRoot, screen, waitFor, within };

export function render(ui: Ui, options?: Options): Result {
	const result = renderSolid(ui, options);
	flush();
	return result;
}

/** One pass fires once per core queue pass; drain while passes keep running. */
const drainPassLimit = 8;

export function flush(): void {
	const hooks = DEV?.hooks;
	const onUpdate = hooks?.onUpdate;
	for (let pass = 0; pass < drainPassLimit; pass++) {
		const progress: Array<boolean> = [];
		if (hooks) hooks.onUpdate = () => progress.push(true);
		drainOnce();
		if (progress.length === 0) break;
	}
	if (hooks) hooks.onUpdate = onUpdate;
}

type FireEvent = typeof dispatchEvent;

const flushingFireEvent = new Proxy(dispatchEvent, {
	apply: (target: FireEvent, self, args: Parameters<FireEvent>) => {
		const dispatched = target.apply(self, args);
		flush();
		return dispatched;
	},
	get: (target: FireEvent, key: string | symbol) => {
		const value: unknown = Reflect.get(target, key, target);
		if (typeof value !== "function") return value;
		const dispatch = value as (...args: Array<unknown>) => boolean;
		return (...args: Array<unknown>): boolean => {
			const dispatched = dispatch(...args);
			flush();
			return dispatched;
		};
	},
});

export const fireEvent = flushingFireEvent;
