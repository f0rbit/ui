import { createDeferred, createEffect, createSignal, isPending, onCleanup } from "solid-js";

export type AsyncLoader<Item> = (query: string, signal: AbortSignal) => Promise<readonly Item[]>;

/**
 * Injectable timer scheduling. The default uses setTimeout; tests pass a
 * manual queue, so no fake timers are needed anywhere.
 */
export type ScheduleFn = (run: () => void, ms: number) => () => void;

export type AsyncOptionsConfig<Item> = {
	/** The loader runs only while this holds (the panel is open) — never on the server. */
	enabled: () => boolean;
	/** The raw query (the typed text); committed through the debounce below. */
	query: () => string;
	load: AsyncLoader<Item>;
	debounceMs: () => number;
	schedule?: ScheduleFn;
};

export type AsyncOptionsState<Item> = {
	/**
	 * The deferred answer. Before the first answer it is `[]`; later loads
	 * keep the previous answer on screen while `pending` reports the refetch.
	 * Read it only inside a `<Loading>` boundary.
	 */
	results: () => readonly Item[];
	/** True while a load is in flight (`isPending` on results). */
	pending: () => boolean;
	/** The committed results as a plain signal — safe to read outside the graph (event handlers, aria attributes). Never suspends. */
	list: () => readonly Item[];
	/** Increments once per landing, so effect applies can react to a landing. */
	landed: () => number;
};

const defaultSchedule: ScheduleFn = (run, ms) => {
	const id = setTimeout(run, ms);
	return () => {
		clearTimeout(id);
	};
};

export function useAsyncOptions<Item>(config: AsyncOptionsConfig<Item>): AsyncOptionsState<Item> {
	const schedule = config.schedule ?? defaultSchedule;
	const [committed, setCommitted] = createSignal("");
	// True once the committed query is current for an open panel; the deferred
	// only loads while armed, so an open never loads a stale question first.
	const [armed, setArmed] = createSignal(false);
	const [list, setList] = createSignal<readonly Item[]>([]);
	const [landed, setLanded] = createSignal(0);
	let cancelTimer: (() => void) | undefined;
	let was_enabled = false;

	onCleanup(() => {
		if (cancelTimer !== undefined) cancelTimer();
	});

	// The debounced query is written from the timer below — never from a
	// computation. Opening commits the raw query at once ("" on a fresh open);
	// typing debounces.
	createEffect(
		() => ({ raw: config.query(), on: config.enabled(), ms: config.debounceMs() }),
		({ raw, on, ms }) => {
			if (cancelTimer !== undefined) {
				cancelTimer();
				cancelTimer = undefined;
			}
			if (!on) {
				was_enabled = false;
				setArmed(false);
				return;
			}
			if (!was_enabled) {
				was_enabled = true;
				setCommitted(raw);
				setArmed(true);
				return;
			}
			cancelTimer = schedule(() => {
				cancelTimer = undefined;
				setCommitted(raw);
			}, ms);
		},
	);

	const results = createDeferred<readonly Item[]>((previous) => {
		if (!config.enabled() || !armed()) {
			// Closed, or an open whose query is not committed yet: keep the last
			// answer as the committed value ([] before the first answer), so the
			// panel shows it while the fresh load runs. Nothing suspends.
			return previous ?? [];
		}
		const controller = new AbortController();
		// Registered before the first await: a superseding run (or close)
		// aborts the in-flight request.
		onCleanup(() => {
			controller.abort();
		});
		return config.load(committed(), controller.signal);
	});

	const pending = () => isPending(() => results());

	// Landing mirrors. The error handler keeps the effect alive across
	// rejections (a rejected load is reported through <Errored>, not here).
	createEffect(() => results(), {
		effect: (rows) => {
			setList(rows);
			setLanded((version) => version + 1);
		},
		error: () => undefined,
	});

	return { results, pending, list, landed };
}
