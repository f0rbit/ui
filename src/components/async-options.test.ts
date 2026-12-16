import { afterEach, describe, expect, test } from "bun:test";
import { createRoot, createSignal } from "solid-js";
import { cleanup, flush, waitFor } from "../../test/solid";
import { useAsyncOptions, type AsyncOptionsState, type ScheduleFn } from "./async-options";

type Call = { query: string; signal: AbortSignal };

const rootDisposers: Array<() => void> = [];

afterEach(() => {
	for (const dispose of rootDisposers.splice(0)) dispose();
	cleanup();
});

/** A manual scheduler: nothing runs until runAll() — no fake timers needed. */
const manualSchedule = (): { schedule: ScheduleFn; runAll: () => void } => {
	const queued: Array<() => void> = [];
	const schedule: ScheduleFn = (run) => {
		queued.push(run);
		return () => {
			const index = queued.indexOf(run);
			if (index >= 0) queued.splice(index, 1);
		};
	};
	const runAll = () => {
		const runs = [...queued];
		queued.length = 0;
		for (const run of runs) run();
	};
	return { schedule, runAll };
};

/** An in-memory loader fake that answers immediately with one derived row. */
const answeringLoader =
	(calls: Call[]) =>
	(query: string, signal: AbortSignal): Promise<readonly string[]> => {
		calls.push({ query, signal });
		return Promise.resolve([`answer:${query}`]);
	};

/** A loader fake whose answers are settled by hand. */
const gatedLoader = (calls: Call[]) => {
	const gates: Array<(answer: readonly string[] | Error) => void> = [];
	const load = (query: string, signal: AbortSignal): Promise<readonly string[]> => {
		calls.push({ query, signal });
		return new Promise((resolve, reject_value) => {
			gates.push((answer) => {
				if (answer instanceof Error) reject_value(answer);
				else resolve(answer);
			});
		});
	};
	const settle = (answer: readonly string[] | Error) => {
		const gate = gates.at(0);
		if (gate !== undefined) {
			gates.shift();
			gate(answer);
		}
	};
	return { load, settle };
};

const useTestOptions = (options: {
	enabled: () => boolean;
	query: () => string;
	load: (query: string, signal: AbortSignal) => Promise<readonly string[]>;
	debounceMs?: () => number;
	schedule?: ScheduleFn;
}): AsyncOptionsState<string> => {
	let state: AsyncOptionsState<string> | undefined;
	createRoot((root_dispose) => {
		state = useAsyncOptions<string>({
			enabled: options.enabled,
			query: options.query,
			load: options.load,
			debounceMs: options.debounceMs ?? (() => 200),
			schedule: options.schedule,
		});
		rootDisposers.push(root_dispose);
	});
	// Effect computes and the first flight start on the scheduled flush.
	flush();
	return state as AsyncOptionsState<string>;
};

describe("useAsyncOptions", () => {
	test("the loader never runs while disabled, even when the debounced query changes", async () => {
		const { schedule, runAll } = manualSchedule();
		const [enabled, setEnabled] = createSignal(false);
		const [raw, setRaw] = createSignal("");
		const calls: Call[] = [];
		const state = useTestOptions({
			enabled,
			query: raw,
			load: answeringLoader(calls),
			debounceMs: () => 5,
			schedule,
		});
		setRaw("typed while closed");
		flush();
		runAll();
		flush();
		expect(calls).toEqual([]);
		expect(state.list()).toEqual([]);

		// Opening commits the raw query at once: the first load is for the text
		// the input shows, not for the stale committed query.
		setEnabled(true);
		flush();
		expect(calls.length).toBe(1);
		expect(calls.at(0)?.query).toBe("typed while closed");
		await waitFor(() => {
			expect(state.list()).toEqual(["answer:typed while closed"]);
		});
	});

	test("opening commits the query at once; typing debounces into the last query", async () => {
		const { schedule, runAll } = manualSchedule();
		const [enabled] = createSignal(true);
		const [raw, setRaw] = createSignal("");
		const calls: Call[] = [];
		const state = useTestOptions({
			enabled,
			query: raw,
			load: answeringLoader(calls),
			debounceMs: () => 5,
			schedule,
		});
		expect(calls.map((call) => call.query)).toEqual([""]);
		await waitFor(() => {
			expect(state.list()).toEqual(["answer:"]);
		});

		setRaw("a");
		flush();
		expect(calls.length).toBe(1);
		setRaw("ab");
		flush();
		// The superseded timer is cancelled: only the last query commits.
		runAll();
		flush();
		expect(calls.map((call) => call.query)).toEqual(["", "ab"]);
		await waitFor(() => {
			expect(state.list()).toEqual(["answer:ab"]);
		});
	});

	test("a superseded in-flight load is aborted through its signal", async () => {
		const { schedule, runAll } = manualSchedule();
		const [enabled] = createSignal(true);
		const [raw, setRaw] = createSignal("");
		const calls: Call[] = [];
		const loader = gatedLoader(calls);
		const state = useTestOptions({ enabled, query: raw, load: loader.load, debounceMs: () => 5, schedule });
		expect(calls.length).toBe(1);
		loader.settle(["first"]);
		await waitFor(() => {
			expect(state.list()).toEqual(["first"]);
		});

		setRaw("next");
		flush();
		runAll();
		flush();
		expect(calls.length).toBe(2);
		expect(calls.at(0)?.signal.aborted).toBe(true);
		expect(calls.at(1)?.query).toBe("next");
		// The flight is visible: the answered node reads as pending.
		expect(state.pending()).toBe(true);

		// While the second load is in flight, the mirror keeps the previous answer.
		expect(state.list()).toEqual(["first"]);
		loader.settle(["second"]);
		await waitFor(() => {
			expect(state.list()).toEqual(["second"]);
		});
		expect(state.pending()).toBe(false);
	});

	test("a rejected load clears busy and keeps the mirror; a later landing recovers", async () => {
		const { schedule, runAll } = manualSchedule();
		const [enabled] = createSignal(true);
		const [raw, setRaw] = createSignal("");
		const calls: Call[] = [];
		const loader = gatedLoader(calls);
		const state = useTestOptions({ enabled, query: raw, load: loader.load, debounceMs: () => 5, schedule });
		loader.settle(["first"]);
		await waitFor(() => {
			expect(state.list()).toEqual(["first"]);
		});

		setRaw("boom");
		flush();
		runAll();
		flush();
		loader.settle(new Error("boom"));
		flush();
		expect(state.list()).toEqual(["first"]);

		setRaw("ok");
		flush();
		runAll();
		flush();
		loader.settle(["third"]);
		await waitFor(() => {
			expect(state.list()).toEqual(["third"]);
		});
	});

	test("closing keeps the last answer as the committed value; reopening refetches", async () => {
		const { schedule } = manualSchedule();
		const [enabled, setEnabled] = createSignal(false);
		const [raw] = createSignal("");
		const calls: Call[] = [];
		const state = useTestOptions({
			enabled,
			query: raw,
			load: answeringLoader(calls),
			debounceMs: () => 5,
			schedule,
		});

		setEnabled(true);
		flush();
		await waitFor(() => {
			expect(state.list()).toEqual(["answer:"]);
		});

		setEnabled(false);
		flush();
		expect(state.list()).toEqual(["answer:"]);
		expect(calls.length).toBe(1);

		setEnabled(true);
		flush();
		expect(calls.length).toBe(2);
		expect(calls.at(1)?.query).toBe("");
		await waitFor(() => {
			expect(state.landed()).toBe(3);
		});
	});
});
