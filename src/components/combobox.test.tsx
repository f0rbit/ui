import { afterEach, describe, expect, test } from "bun:test";
import { createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { cleanup, fireEvent, flush, render, waitFor, within } from "../../test/solid";
import { Combobox, type ComboboxLoader, type ComboboxOption } from "./combobox";
import type { ScheduleFn } from "./async-options";
import { type Rank } from "./rank";
import { Modal, ModalBody } from "./modal";

afterEach(cleanup);

const noop = () => undefined;

const baseOf = (screen: ReturnType<typeof render>) => within(screen.baseElement);
const panelOf = (screen: ReturnType<typeof render>) => within(screen.baseElement).queryByRole("listbox");
const optionsOf = (screen: ReturnType<typeof render>) => within(screen.baseElement).queryAllByRole("option");
const optionOf = (screen: ReturnType<typeof render>, name: string) =>
	within(screen.baseElement).getByRole("option", { name });
const inputOf = (screen: ReturnType<typeof render>) => screen.baseElement.querySelector<HTMLInputElement>("input");
const type = (screen: ReturnType<typeof render>, text: string) => {
	const input = within(screen.baseElement).getByRole("combobox");
	fireEvent.input(input, { target: { value: text } });
	return input;
};

const repos: ComboboxOption<string>[] = [
	{ value: "atlas", label: "Atlas", keywords: "infra" },
	{ value: "pulse", label: "Pulse" },
	{ value: "vault", label: "Vault", disabled: true },
];

const recent: ComboboxOption<string>[] = [
	{ value: "deploy failed", label: "deploy failed" },
	{ value: "p95 latency", label: "p95 latency" },
	{ value: "toast aria", label: "toast aria" },
];

const selectCombobox = () => {
	const [value, setValue] = createSignal<string | null>(null);
	const screen = render(() => <Combobox label="repo" options={repos} value={value()} onChange={setValue} clearable />);
	return { screen, base: baseOf(screen), value, setValue };
};

const selectWithPreset = () => {
	const [value, setValue] = createSignal<string | null>("atlas");
	const screen = render(() => <Combobox label="repo" options={repos} value={value()} onChange={setValue} />);
	return { screen, base: baseOf(screen), value, setValue };
};

const freeCombobox = () => {
	const typed: string[] = [];
	const commits: string[] = [];
	const [text, setText] = createSignal("");
	const screen = render(() => (
		<Combobox
			mode="free"
			label="search"
			options={recent}
			value={text()}
			onChange={(next) => {
				typed.push(next);
				setText(next);
			}}
			onCommit={(next) => commits.push(next)}
		/>
	));
	return { screen, base: baseOf(screen), text, setText, typed, commits };
};

/** A Combobox inside an open Modal: the Escape-stop contract with Modal. */
const modalCombobox = (mode: "select" | "free") => {
	const [modalOpen, setModalOpen] = createSignal(false);
	const [value, setValue] = createSignal<string | null>(mode === "free" ? "" : null);
	const screen = render(() => (
		<>
			<button type="button" onClick={() => setModalOpen(true)}>
				open modal
			</button>
			<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
				<ModalBody>
					{mode === "free" ? (
						<Combobox mode="free" label="search" options={recent} value={value() ?? ""} onChange={setValue} />
					) : (
						<Combobox label="repo" options={repos} value={value()} onChange={setValue} />
					)}
				</ModalBody>
			</Modal>
		</>
	));
	return { base: baseOf(screen), screen };
};

describe("Combobox (shared)", () => {
	test("the input carries the APG combobox attributes", () => {
		const { screen, base } = selectCombobox();
		const input = screen.getByRole("combobox");
		expect(input.getAttribute("aria-autocomplete")).toBe("list");
		expect(input.getAttribute("aria-expanded")).toBe("false");
		expect(input.getAttribute("aria-label")).toBe("repo");

		fireEvent.keyDown(input, { key: "ArrowDown" });
		const panel = base.getByRole("listbox");
		expect(input.getAttribute("aria-expanded")).toBe("true");
		expect(input.getAttribute("aria-controls")).toBe(panel.id);
	});

	test("ArrowDown/Alt+Down open, and the first enabled match auto-highlights (select mode)", () => {
		const { screen } = selectCombobox();
		const input = screen.getByRole("combobox");
		fireEvent.keyDown(input, { key: "ArrowDown" });
		const atlas = optionOf(screen, "Atlas");
		expect(atlas.getAttribute("data-highlighted")).not.toBeNull();
		expect(input.getAttribute("aria-activedescendant")).toBe(atlas.id);
		expect(optionOf(screen, "Vault").getAttribute("data-highlighted")).toBeNull();

		fireEvent.keyDown(input, { key: "Escape" });
		fireEvent.keyDown(input, { key: "ArrowDown", altKey: true });
		expect(panelOf(screen)).not.toBeNull();
	});

	test("arrows wrap over enabled matches and skip the disabled option", () => {
		const { screen } = selectCombobox();
		const input = screen.getByRole("combobox");
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(input.getAttribute("aria-activedescendant")).toBe(optionOf(screen, "Atlas").id);
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(input.getAttribute("aria-activedescendant")).toBe(optionOf(screen, "Pulse").id);
		fireEvent.keyDown(input, { key: "ArrowDown" });
		// Wrapped past the disabled Vault.
		expect(input.getAttribute("aria-activedescendant")).toBe(optionOf(screen, "Atlas").id);
		fireEvent.keyDown(input, { key: "ArrowUp" });
		expect(input.getAttribute("aria-activedescendant")).toBe(optionOf(screen, "Pulse").id);
	});

	test("typing filters via the default rank, and a custom rank orders the results", () => {
		const { screen, base } = selectCombobox();
		type(screen, "at");
		expect(optionsOf(screen).length).toBe(1);
		expect(optionOf(screen, "Atlas")).not.toBeNull();

		fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
		type(screen, "zzz");
		expect(base.queryByText("No matches")).not.toBeNull();

		const ranked = render(() => (
			<Combobox
				label="repo"
				options={repos}
				value={null}
				onChange={noop}
				rank={(_query, option) => (option.value === "pulse" ? -1 : 0)}
			/>
		));
		fireEvent.keyDown(ranked.getByRole("combobox"), { key: "ArrowDown" });
		const names = optionsOf(ranked).map((option) => option.textContent);
		expect(names).toEqual(["Pulse", "Atlas", "Vault"]);
	});

	test("aria-activedescendant tracks the highlight and is absent with nothing highlighted", () => {
		const { screen } = selectCombobox();
		const input = type(screen, "at");
		expect(input.getAttribute("aria-activedescendant")).toBe(optionOf(screen, "Atlas").id);
		fireEvent.keyDown(input, { key: "ArrowDown" });
		// No second enabled match: the highlight wraps back to Atlas.
		expect(input.getAttribute("aria-activedescendant")).toBe(optionOf(screen, "Atlas").id);
	});

	test("the outside pointerdown closes the panel; a press inside keeps it open", () => {
		const { screen } = selectCombobox();
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		expect(panelOf(screen)).not.toBeNull();
		fireEvent.pointerDown(document.body);
		expect(panelOf(screen)).toBeNull();

		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		fireEvent.pointerDown(screen.getByRole("combobox"));
		expect(panelOf(screen)).not.toBeNull();
	});

	test("the fallback path (no Popover API) keeps the CSS panel without a popover attribute", () => {
		const { screen, base } = selectCombobox();
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		const panel = base.getByRole("listbox");
		expect(panel.getAttribute("popover")).toBeNull();
		expect(panel.classList.contains("dropdown-menu")).toBe(true);
	});

	test("a disabled combobox disables the input and renders nothing interactive", () => {
		const screen = render(() => <Combobox label="repo" options={repos} value={null} onChange={noop} disabled />);
		expect(screen.getByRole("combobox").hasAttribute("disabled")).toBe(true);
		expect(screen.container.querySelector(".combobox-disabled")).not.toBeNull();
	});
});

describe("Combobox select mode", () => {
	test("the input shows the selected option's label", () => {
		const { screen } = selectWithPreset();
		expect(inputOf(screen)?.value).toBe("Atlas");
	});

	test("the first match auto-highlights while typing; Enter selects it, shows its label and closes", () => {
		const { screen, value } = selectCombobox();
		const input = type(screen, "at");
		expect(value()).toBeNull();

		fireEvent.keyDown(input, { key: "Enter" });
		expect(value()).toBe("atlas");
		expect(panelOf(screen)).toBeNull();
		expect(inputOf(screen)?.value).toBe("Atlas");
	});

	test("clicking an option selects it", () => {
		const { screen, value } = selectCombobox();
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		fireEvent.click(optionOf(screen, "Pulse"));
		expect(value()).toBe("pulse");
		expect(panelOf(screen)).toBeNull();
	});

	test("blur closes the panel and reverts the text to the selected label", () => {
		const { screen, value } = selectWithPreset();
		const input = type(screen, "pu");
		fireEvent.blur(input);
		expect(panelOf(screen)).toBeNull();
		expect(value()).toBe("atlas");
		expect(inputOf(screen)?.value).toBe("Atlas");
	});

	test("aria-selected marks the option matching the value", () => {
		const { screen } = selectWithPreset();
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		expect(optionOf(screen, "Atlas").getAttribute("aria-selected")).toBe("true");
		expect(optionOf(screen, "Pulse").getAttribute("aria-selected")).toBe("false");
	});

	test("Escape: open closes without reaching the document; closed with an edit reverts; otherwise bubbles", () => {
		const { screen } = selectWithPreset();
		const seen: string[] = [];
		document.addEventListener("keydown", (e) => seen.push(e.key));
		const input = type(screen, "pu");
		fireEvent.keyDown(input, { key: "Escape" });
		expect(panelOf(screen)).toBeNull();
		// The panel was still open and the text was an edit — Escape is held here either way.
		expect(seen).toEqual([]);
		expect(inputOf(screen)?.value).toBe("pu");

		fireEvent.keyDown(input, { key: "Escape" });
		// Closed and the text is not the selected label: the text reverts, and Escape bubbles.
		expect(inputOf(screen)?.value).toBe("Atlas");
		expect(seen).toEqual(["Escape"]);

		fireEvent.keyDown(input, { key: "Escape" });
		// Nothing left to revert: it just bubbles.
		expect(seen).toEqual(["Escape", "Escape"]);
	});

	test("the clear button calls onChange(null) and empties the text; it is hidden without a value", () => {
		const [value, setValue] = createSignal<string | null>("atlas");
		const screen = render(() => (
			<Combobox label="repo" options={repos} value={value()} onChange={setValue} clearable />
		));
		const base = baseOf(screen);
		const clear = base.getByRole("button", { name: "Clear repo" });
		// The clear button sits INSIDE the field's border (NumberInput recipe), so the field's
		// width never changes when it appears or disappears.
		expect(clear.closest(".combobox-field")).not.toBeNull();
		fireEvent.click(clear);
		expect(value()).toBeNull();
		expect(inputOf(screen)?.value).toBe("");

		const fresh = render(() => <Combobox label="repo" options={repos} value={null} onChange={noop} clearable />);
		expect(within(fresh.baseElement).queryByRole("button", { name: "Clear repo" })).toBeNull();
	});
});

describe("Combobox free mode", () => {
	test("every keystroke calls onChange(text) and nothing is highlighted until an arrow", () => {
		const { screen, typed } = freeCombobox();
		type(screen, "p9");
		expect(typed).toEqual(["p9"]);
		expect(screen.getByRole("combobox").getAttribute("aria-activedescendant")).toBeNull();
		expect(optionsOf(screen).at(0)?.getAttribute("data-highlighted")).toBeNull();
	});

	test("typing filters the suggestions via the default rank", () => {
		const { screen } = freeCombobox();
		type(screen, "a");
		expect(optionsOf(screen).length).toBe(3);
		type(screen, "p9");
		expect(optionsOf(screen).length).toBe(1);
	});

	test("Enter with no highlight commits the typed text, not a suggestion", () => {
		const { screen, typed, commits } = freeCombobox();
		const input = type(screen, "p9");
		fireEvent.keyDown(input, { key: "Enter" });
		expect(commits).toEqual(["p9"]);
		expect(typed).toEqual(["p9"]);
		expect(panelOf(screen)).toBeNull();
	});

	test("ArrowDown + Enter accepts the highlighted suggestion", () => {
		const { screen, typed, commits } = freeCombobox();
		const input = type(screen, "p9");
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(screen.getByRole("combobox").getAttribute("aria-activedescendant")).toBe(optionOf(screen, "p95 latency").id);
		fireEvent.keyDown(input, { key: "Enter" });
		expect(typed).toEqual(["p9", "p95 latency"]);
		expect(commits).toEqual([]);
		expect(panelOf(screen)).toBeNull();
	});

	test("Enter commits with the panel closed too", () => {
		const { screen, commits } = freeCombobox();
		const input = type(screen, "zz");
		expect(panelOf(screen)).toBeNull();
		fireEvent.keyDown(input, { key: "Enter" });
		expect(commits).toEqual(["zz"]);
	});

	test("blur keeps the typed text and closes", () => {
		const { screen, text } = freeCombobox();
		const input = type(screen, "p9");
		fireEvent.blur(input);
		expect(panelOf(screen)).toBeNull();
		expect(text()).toBe("p9");
		expect(inputOf(screen)?.value).toBe("p9");
	});

	test("Escape when closed does not clear the text and bubbles to the document", () => {
		const { screen, text } = freeCombobox();
		const seen: string[] = [];
		document.addEventListener("keydown", (e) => seen.push(e.key));
		// "zz" has no matches, so the panel is closed before the Escape.
		const input = type(screen, "zz");
		expect(panelOf(screen)).toBeNull();
		fireEvent.keyDown(input, { key: "Escape" });
		expect(text()).toBe("zz");
		expect(inputOf(screen)?.value).toBe("zz");
		expect(seen).toEqual(["Escape"]);
	});

	test("no matches closes the panel (aria-expanded=false) while typing continues", () => {
		const { screen } = freeCombobox();
		type(screen, "zz");
		expect(screen.getByRole("combobox").getAttribute("aria-expanded")).toBe("false");
		expect(panelOf(screen)).toBeNull();
		expect(inputOf(screen)?.value).toBe("zz");

		type(screen, "p95");
		expect(screen.getByRole("combobox").getAttribute("aria-expanded")).toBe("true");
	});

	test("aria-selected marks the option matching the text exactly", () => {
		const { screen } = freeCombobox();
		type(screen, "p9");
		expect(optionOf(screen, "p95 latency").getAttribute("aria-selected")).toBe("false");
		type(screen, "toast aria");
		expect(optionOf(screen, "toast aria").getAttribute("aria-selected")).toBe("true");
		expect(screen.getByRole("combobox").getAttribute("aria-activedescendant")).toBeNull();
	});
});

describe("Combobox Escape next to a Modal", () => {
	test("select: Escape on the open listbox closes only the listbox; the next Escape closes the Modal", () => {
		const { base } = modalCombobox("select");
		fireEvent.click(base.getByRole("button", { name: "open modal" }));
		const input = base.getByRole("combobox");
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(base.queryByRole("listbox")).not.toBeNull();

		fireEvent.keyDown(input, { key: "Escape" });
		expect(base.queryByRole("listbox")).toBeNull();
		expect(document.querySelector("dialog")).not.toBeNull();

		fireEvent.keyDown(document, { key: "Escape" });
		expect(document.querySelector("dialog")).toBeNull();
	});

	test("free: Escape on the open listbox closes only the listbox and keeps the text", () => {
		const { base, screen } = modalCombobox("free");
		fireEvent.click(base.getByRole("button", { name: "open modal" }));
		const input = type(screen, "p9");
		expect(base.queryByRole("listbox")).not.toBeNull();

		fireEvent.keyDown(input, { key: "Escape" });
		expect(base.queryByRole("listbox")).toBeNull();
		expect(document.querySelector("dialog")).not.toBeNull();
		expect(inputOf(screen)?.value).toBe("p9");

		fireEvent.keyDown(document, { key: "Escape" });
		expect(document.querySelector("dialog")).toBeNull();
	});
});

describe("Combobox types", () => {
	test("mode/handler mismatches do not compile", () => {
		render(() => (
			// @ts-expect-error — free options are ComboboxOption<string>; numbers don't compile
			<Combobox mode="free" label="numeric" options={[{ value: 1, label: "one" }]} value="1" onChange={noop} />
		));
		render(() => (
			// @ts-expect-error — onCommit belongs to free mode; the compiler rejects it on select
			<Combobox
				label="select"
				options={[{ value: "one", label: "one" }]}
				value={null}
				onChange={noop}
				onCommit={noop}
			/>
		));
	});
});

describe("Combobox caption", () => {
	test("the caption renders above the field and names the input, with no double label (select)", () => {
		const { screen } = selectCombobox();
		const caption = screen.container.querySelector(".field-caption");
		expect(caption?.textContent).toBe("repo");
		expect(screen.getByRole("combobox", { name: "repo" })).toBeTruthy();
		expect(screen.container.querySelector("label")).toBeNull();
	});

	test("the caption renders in all four modes", () => {
		expect(selectCombobox().screen.container.querySelector(".field-caption")?.textContent).toBe("repo");
		expect(freeCombobox().screen.container.querySelector(".field-caption")?.textContent).toBe("search");

		const asyncSelect = render(() => (
			<Combobox label="person" loadOptions={() => Promise.resolve(people)} value={null} onChange={noop} />
		));
		expect(asyncSelect.container.querySelector(".field-caption")?.textContent).toBe("person");

		const asyncFree = render(() => (
			<Combobox mode="free" label="search" loadOptions={() => Promise.resolve(people)} value="" onChange={noop} />
		));
		expect(asyncFree.container.querySelector(".field-caption")?.textContent).toBe("search");
	});

	test("hideLabel hides the caption but keeps the accessible name", () => {
		const screen = render(() => <Combobox label="repo" options={repos} value={null} onChange={noop} hideLabel />);
		expect(screen.container.querySelector(".field-caption")).toBeNull();
		expect(screen.getByRole("combobox", { name: "repo" })).toBeTruthy();
	});
});

const people: ComboboxOption<string>[] = [
	{ value: "grace", label: "Grace Hopper" },
	{ value: "alan", label: "Alan Turing" },
	{ value: "ada", label: "Ada Lovelace" },
];

const others: ComboboxOption<string>[] = [{ value: "linus", label: "Linus Torvalds" }];

const graceRank: Rank<ComboboxOption<string>> = (_query, option) => (option.value === "grace" ? -1 : 0);

type LoaderCall = { query: string; signal: AbortSignal };

/** An in-memory loader fake whose answers are settled by hand — no mocks. */
const loaderFake = () => {
	const calls: LoaderCall[] = [];
	const gates: Array<(answer: readonly ComboboxOption<string>[] | Error | string) => void> = [];
	const load: ComboboxLoader<string> = (query, signal) => {
		calls.push({ query, signal });
		// The reject parameter is narrowed to Error so a non-Error reason can only
		// cross as a downcast — the runtime value stays whatever the gate answers.
		return new Promise((resolve, reject_value: (reason: Error) => void) => {
			gates.push((answer) => {
				// A string answer rejects with that non-Error reason: the component's
				// generic-fallback branch needs it.
				if (typeof answer === "string") {
					const reason: unknown = answer;
					reject_value(reason as Error);
				} else if (answer instanceof Error) reject_value(answer);
				else resolve(answer);
			});
		});
	};
	const settle = (answer: readonly ComboboxOption<string>[] | Error | string) => {
		const gate = gates.at(0);
		if (gate !== undefined) {
			gates.shift();
			gate(answer);
		}
	};
	return { load, calls, settle };
};

/**
 * A manual debounce queue: commits run only when runAll() is called, so no
 * async test depends on real timers (the default setTimeout schedule is what
 * made these tests wall-clock sensitive on loaded CI runners).
 */
const manualQueue = (): { schedule: ScheduleFn; runAll: () => void } => {
	const queued: Array<() => void> = [];
	const schedule: ScheduleFn = (run) => {
		queued.push(run);
		return () => {
			const index = queued.indexOf(run);
			if (index >= 0) queued.splice(index, 1);
		};
	};
	const runAll = (): void => {
		const runs = [...queued];
		queued.length = 0;
		for (const run of runs) run();
	};
	return { schedule, runAll };
};

/**
 * Drains the promise continuations a settle() schedules and commits the
 * reactive work, so a landed search is fully applied (list mirror, landing
 * effect, DOM) without any macrotask. The following waitFor then resolves on
 * its first synchronous check — no MutationObserver/interval delivery needed,
 * which is what stalled these tests on starved CI runners.
 */
const drain = async (): Promise<void> => {
	await Promise.resolve();
	flush();
	await Promise.resolve();
	flush();
};

const asyncSelectCombobox = (
	load: ComboboxLoader<string>,
	extra?: {
		loadingState?: JSX.Element;
		errorState?: (error: unknown, retry: () => void) => JSX.Element;
	},
) => {
	const queue = manualQueue();
	const chosen: Array<ComboboxOption<string> | null> = [];
	const [value, setValue] = createSignal<ComboboxOption<string> | null>(null);
	const screen = render(() => (
		<Combobox
			label="person"
			loadOptions={load}
			value={value()}
			onChange={(option: ComboboxOption<string> | null) => {
				chosen.push(option);
				setValue(option);
			}}
			clearable
			debounceMs={0}
			schedule={queue.schedule}
			loadingState={extra?.loadingState}
			errorState={extra?.errorState}
		/>
	));
	const runAll = (): void => {
		// Commits the queued debounce write and the reactive work it schedules,
		// so the loader's call has happened before the next line runs.
		queue.runAll();
		flush();
	};
	return { screen, base: baseOf(screen), value, setValue, chosen, runAll };
};

const asyncFreeCombobox = (load: ComboboxLoader<string>) => {
	const queue = manualQueue();
	const typed: string[] = [];
	const commits: string[] = [];
	const [text, setText] = createSignal("");
	const screen = render(() => (
		<Combobox
			mode="free"
			label="search"
			loadOptions={load}
			value={text()}
			onChange={(next) => {
				typed.push(next);
				setText(next);
			}}
			onCommit={(next) => commits.push(next)}
			debounceMs={0}
			schedule={queue.schedule}
		/>
	));
	const runAll = (): void => {
		queue.runAll();
		flush();
	};
	return { screen, base: baseOf(screen), text, setText, typed, commits, runAll };
};

describe("Combobox async option source (select)", () => {
	test('the loader runs only while open; the first open loads "" and shows the loading state', async () => {
		const fake = loaderFake();
		const { screen, base } = asyncSelectCombobox(fake.load, { loadingState: <div>Loading people…</div> });
		expect(fake.calls).toEqual([]);

		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		expect(fake.calls.length).toBe(1);
		expect(fake.calls.at(0)?.query).toBe("");
		await waitFor(() => {
			expect(base.queryByText("Loading people…")).not.toBeNull();
		});

		// Escape while the load is in flight closes the panel and aborts the request.
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
		expect(panelOf(screen)).toBeNull();
		await drain();
		await waitFor(() => {
			expect(fake.calls.at(0)?.signal.aborted).toBe(true);
		});
		expect(fake.calls.length).toBe(1);
	});

	test("loaded rows render with the keyboard model intact and selecting carries the option", async () => {
		const fake = loaderFake();
		const { screen, chosen } = asyncSelectCombobox(fake.load);
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});
		expect(panelOf(screen)).not.toBeNull();

		// Nothing is highlighted right after a landing; the arrows take over.
		expect(screen.getByRole("combobox").getAttribute("aria-activedescendant")).toBeNull();
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		expect(screen.getByRole("combobox").getAttribute("aria-activedescendant")).toBe(
			optionOf(screen, "Grace Hopper").id,
		);
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		expect(screen.getByRole("combobox").getAttribute("aria-activedescendant")).toBe(optionOf(screen, "Alan Turing").id);

		fireEvent.click(optionOf(screen, "Ada Lovelace"));
		expect(chosen).toEqual([{ value: "ada", label: "Ada Lovelace" }]);
		expect(inputOf(screen)?.value).toBe("Ada Lovelace");
		expect(panelOf(screen)).toBeNull();
		expect(screen.getByRole("combobox").getAttribute("aria-expanded")).toBe("false");
	});

	test("a refetch keeps the previous rows, shows the status row and sets aria-busy", async () => {
		const fake = loaderFake();
		const { screen, base, runAll } = asyncSelectCombobox(fake.load);
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});

		const input = screen.getByRole("combobox");
		fireEvent.input(input, { target: { value: "a" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});
		expect(fake.calls.at(1)?.query).toBe("a");
		const listbox = base.getByRole("listbox");
		expect(listbox.getAttribute("aria-busy")).toBe("true");
		expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		expect(base.getByText("Searching…")).not.toBeNull();

		fake.settle(others);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Linus Torvalds")).not.toBeNull();
		});
		expect(listbox.getAttribute("aria-busy")).toBeNull();
		expect(base.queryByText("Searching…")).toBeNull();
	});

	test("while a refetch is pending, stale rows are dimmed and unhighlighted and Enter is inert", async () => {
		const fake = loaderFake();
		const { screen, base, chosen, runAll } = asyncSelectCombobox(fake.load);
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});
		// A highlight exists before the new search (the normal post-landing rule).
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		expect(screen.getByRole("combobox").getAttribute("aria-activedescendant")).toBe(
			optionOf(screen, "Grace Hopper").id,
		);

		const input = screen.getByRole("combobox");
		fireEvent.input(input, { target: { value: "zz" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});

		const listbox = base.getByRole("listbox");
		expect(listbox.getAttribute("aria-busy")).toBe("true");
		// The active descendant clears while the rows on screen are stale.
		expect(input.getAttribute("aria-activedescendant")).toBeNull();
		// Enter does nothing in select mode: no selection, the panel stays open.
		fireEvent.keyDown(input, { key: "Enter" });
		expect(chosen).toEqual([]);
		expect(base.queryByRole("listbox")).not.toBeNull();

		// Landing re-highlights per the normal rule: the first enabled match.
		fake.settle(others);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Linus Torvalds")).not.toBeNull();
		});
		expect(listbox.getAttribute("aria-busy")).toBeNull();
		expect(input.getAttribute("aria-activedescendant")).toBe(optionOf(screen, "Linus Torvalds").id);
	});

	test("free mode: Enter while a search is pending still commits the typed text", async () => {
		const fake = loaderFake();
		const { screen, commits, runAll } = asyncFreeCombobox(fake.load);
		const input = screen.getByRole("combobox");
		fireEvent.input(input, { target: { value: "a" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		expect(panelOf(screen)).not.toBeNull();

		fireEvent.keyDown(input, { key: "Enter" });
		expect(commits).toEqual(["a"]);
		expect(panelOf(screen)).toBeNull();
	});

	test("typing debounces into one load with the final query", async () => {
		const fake = loaderFake();
		const { screen, runAll } = asyncSelectCombobox(fake.load);
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});

		const input = screen.getByRole("combobox");
		fireEvent.input(input, { target: { value: "g" } });
		fireEvent.input(input, { target: { value: "gr" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});
		expect(fake.calls.at(1)?.query).toBe("gr");
	});

	test("a superseded request is aborted through its signal", async () => {
		const fake = loaderFake();
		const { screen, runAll } = asyncSelectCombobox(fake.load);
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});

		fireEvent.input(screen.getByRole("combobox"), { target: { value: "g" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});
		fake.settle(others);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Linus Torvalds")).not.toBeNull();
		});

		fireEvent.input(screen.getByRole("combobox"), { target: { value: "ga" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(3);
		});
		expect(fake.calls.at(1)?.signal.aborted).toBe(true);
		expect(fake.calls.at(2)?.signal.aborted).toBe(false);
	});

	test("a rejection shows the error row and Retry re-calls the loader", async () => {
		const fake = loaderFake();
		const { screen, base } = asyncSelectCombobox(fake.load);
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(new Error("boom"));
		await drain();
		await waitFor(() => {
			expect(base.getByText("Couldn't load results (boom)")).not.toBeNull();
		});
		expect(fake.calls.length).toBe(1);

		fireEvent.click(base.getByRole("button", { name: "Retry" }));
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});
		expect(base.queryByText("Couldn't load results (boom)")).toBeNull();
	});

	test("the default error row shows the Error message, or a generic one for non-Errors, with a secondary Retry", async () => {
		const fake = loaderFake();
		const { screen, base } = asyncSelectCombobox(fake.load);
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(new Error("boom"));
		await drain();
		await waitFor(() => {
			expect(base.getByText("Couldn't load results (boom)")).not.toBeNull();
		});
		const failed = screen.container.querySelector(".combobox-failed");
		expect(failed?.querySelector(".btn-secondary")).not.toBeNull();
		expect(failed?.querySelector(".btn-ghost")).toBeNull();

		// A rejection with a non-Error reason gets the generic fallback message.
		fireEvent.click(base.getByRole("button", { name: "Retry" }));
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});
		fake.settle("no dice");
		await drain();
		await waitFor(() => {
			expect(base.getByText("Couldn't load results (something went wrong)")).not.toBeNull();
		});
	});

	/**
	 * The browser's mousedown default moves focus off the input, and blur closes
	 * the panel before the click can land — exactly what a real browser does and
	 * happy-dom doesn't chain. Reproduce the chain here only when the mousedown's
	 * default leaked through (not prevented): that is the behaviour under test.
	 */
	const pressInPanel = (screen: ReturnType<typeof render>, target: HTMLElement) => {
		if (fireEvent.mouseDown(target)) fireEvent.blur(within(screen.baseElement).getByRole("combobox"));
		return panelOf(screen) !== null;
	};

	test("mousedown on the default Retry keeps the panel open and the click reloads", async () => {
		const fake = loaderFake();
		const { screen, base } = asyncSelectCombobox(fake.load);
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(new Error("boom"));
		await drain();
		await waitFor(() => {
			expect(base.getByRole("button", { name: "Retry" })).not.toBeNull();
		});
		expect(fake.calls.length).toBe(1);

		const retry = base.getByRole("button", { name: "Retry" });
		expect(pressInPanel(screen, retry)).toBe(true);

		fireEvent.click(retry);
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});
		expect(base.queryByText("Couldn't load results (boom)")).toBeNull();
	});

	test("a custom errorState row stays interactive under the same press sequence", async () => {
		const fake = loaderFake();
		const { screen, base } = asyncSelectCombobox(fake.load, {
			errorState: (_error, retry) => (
				<button type="button" onClick={retry}>
					try again
				</button>
			),
		});
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(new Error("boom"));
		await drain();
		await waitFor(() => {
			expect(base.getByRole("button", { name: "try again" })).not.toBeNull();
		});

		const again = base.getByRole("button", { name: "try again" });
		expect(pressInPanel(screen, again)).toBe(true);

		fireEvent.click(again);
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});
	});

	test("blur with the focus moving into the panel is not a dismissal", async () => {
		const fake = loaderFake();
		const { screen, base } = asyncSelectCombobox(fake.load);
		const input = screen.getByRole("combobox");
		fireEvent.keyDown(input, { key: "ArrowDown" });
		await waitFor(() => {
			expect(base.queryByRole("listbox")).not.toBeNull();
		});

		const panel = base.getByRole("listbox");
		fireEvent.blur(input, { relatedTarget: panel });
		expect(panelOf(screen)).not.toBeNull();

		// Focus leaving the panel region still closes.
		fireEvent.blur(input, { relatedTarget: document.body });
		expect(panelOf(screen)).toBeNull();
	});

	test("a custom errorState receives the error and its retry re-calls the loader", async () => {
		const fake = loaderFake();
		const { screen, base } = asyncSelectCombobox(fake.load, {
			errorState: (error, retry) => (
				<button type="button" onClick={retry}>
					again {(error as Error).message}
				</button>
			),
		});
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(new Error("boom"));
		await drain();
		await waitFor(() => {
			expect(base.getByRole("button", { name: "again boom" })).not.toBeNull();
		});

		fireEvent.click(base.getByRole("button", { name: "again boom" }));
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});
	});

	test("the clear button calls onChange(null) and the field shows the selected label", async () => {
		const fake = loaderFake();
		const { screen, chosen } = asyncSelectCombobox(fake.load);
		fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});
		fireEvent.click(optionOf(screen, "Grace Hopper"));
		expect(chosen).toEqual([{ value: "grace", label: "Grace Hopper" }]);

		fireEvent.click(baseOf(screen).getByRole("button", { name: "Clear person" }));
		expect(chosen.at(1)).toBeNull();
		expect(inputOf(screen)?.value).toBe("");
	});

	test("Escape on the open listbox inside a Modal still closes only the listbox", async () => {
		const fake = loaderFake();
		const [modalOpen, setModalOpen] = createSignal(false);
		const [value, setValue] = createSignal<ComboboxOption<string> | null>(null);
		const screen = render(() => (
			<>
				<button type="button" onClick={() => setModalOpen(true)}>
					open modal
				</button>
				<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
					<ModalBody>
						<Combobox
							label="person"
							loadOptions={fake.load}
							value={value()}
							onChange={(option: ComboboxOption<string> | null) => {
								setValue(option);
							}}
						/>
					</ModalBody>
				</Modal>
			</>
		));
		const base = baseOf(screen);
		fireEvent.click(base.getByRole("button", { name: "open modal" }));
		fireEvent.keyDown(base.getByRole("combobox"), { key: "ArrowDown" });
		await waitFor(() => {
			expect(base.queryByRole("listbox")).not.toBeNull();
		});
		expect(fake.calls.length).toBe(1);
		expect(document.querySelector("dialog")).not.toBeNull();

		fireEvent.keyDown(base.getByRole("combobox"), { key: "Escape" });
		expect(base.queryByRole("listbox")).toBeNull();
		expect(document.querySelector("dialog")).not.toBeNull();

		fireEvent.keyDown(document, { key: "Escape" });
		expect(document.querySelector("dialog")).toBeNull();
	});
});

describe("Combobox async option source (free)", () => {
	test("typing opens the panel with the status row, and a landed empty search closes it", async () => {
		const fake = loaderFake();
		const { screen, base, typed, runAll } = asyncFreeCombobox(fake.load);
		const input = screen.getByRole("combobox");
		fireEvent.input(input, { target: { value: "zz" } });
		expect(typed).toEqual(["zz"]);
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		expect(fake.calls.at(0)?.query).toBe("zz");
		expect(panelOf(screen)).not.toBeNull();
		expect(base.getByText("Searching…")).not.toBeNull();

		fake.settle([]);
		await drain();
		await waitFor(() => {
			expect(panelOf(screen)).toBeNull();
		});
	});

	test("a landed search with matches keeps the panel open and suggestions accept into the text", async () => {
		const fake = loaderFake();
		const { screen, typed, commits, runAll } = asyncFreeCombobox(fake.load);
		const input = screen.getByRole("combobox");
		fireEvent.input(input, { target: { value: "a" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});

		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(input.getAttribute("aria-activedescendant")).toBe(optionOf(screen, "Grace Hopper").id);
		fireEvent.keyDown(input, { key: "Enter" });
		expect(typed).toEqual(["a", "grace"]);
		expect(commits).toEqual([]);
		expect(panelOf(screen)).toBeNull();
	});

	test("two consecutive landings: a final empty search still closes the panel", async () => {
		const fake = loaderFake();
		const { screen, runAll } = asyncFreeCombobox(fake.load);
		const input = screen.getByRole("combobox");
		fireEvent.input(input, { target: { value: "a" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		// Typing again while the first search is still in flight, past the debounce.
		fireEvent.input(input, { target: { value: "ab" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});
		fake.settle(people);
		await Promise.resolve();
		fake.settle([]);
		await drain();
		await waitFor(() => {
			expect(panelOf(screen)).toBeNull();
		});
	});

	test("a search landing after an earlier landed search closes when empty", async () => {
		const fake = loaderFake();
		const { screen, runAll } = asyncFreeCombobox(fake.load);
		const input = screen.getByRole("combobox");
		fireEvent.input(input, { target: { value: "a" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});
		fireEvent.input(input, { target: { value: "az" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});
		fake.settle([]);
		await drain();
		await waitFor(() => {
			expect(panelOf(screen)).toBeNull();
		});
	});

	test("empty, then typing again and landing empty again closes both times", async () => {
		const fake = loaderFake();
		const { screen, runAll } = asyncFreeCombobox(fake.load);
		const input = screen.getByRole("combobox");
		fireEvent.input(input, { target: { value: "z" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle([]);
		await drain();
		await waitFor(() => {
			expect(panelOf(screen)).toBeNull();
		});
		fireEvent.input(input, { target: { value: "zz" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});
		fake.settle([]);
		await drain();
		await waitFor(() => {
			expect(panelOf(screen)).toBeNull();
		});
	});

	test("three keystrokes across slow landings: the last empty landing closes", async () => {
		const fake = loaderFake();
		const { screen, runAll } = asyncFreeCombobox(fake.load);
		const input = screen.getByRole("combobox");
		fireEvent.input(input, { target: { value: "a" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle(people);
		await drain();
		await waitFor(() => {
			expect(optionOf(screen, "Grace Hopper")).not.toBeNull();
		});
		fireEvent.input(input, { target: { value: "ab" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(2);
		});
		fireEvent.input(input, { target: { value: "abc" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(3);
		});
		fake.settle(others);
		fake.settle([]);
		fake.settle([]);
		await drain();
		await waitFor(() => {
			expect(panelOf(screen)).toBeNull();
		});
	});

	test("Enter with nothing highlighted commits the typed text", async () => {
		const fake = loaderFake();
		const { screen, typed, commits, runAll } = asyncFreeCombobox(fake.load);
		const input = screen.getByRole("combobox");
		fireEvent.input(input, { target: { value: "zz" } });
		runAll();
		await waitFor(() => {
			expect(fake.calls.length).toBe(1);
		});
		fake.settle([]);
		await drain();
		await waitFor(() => {
			expect(panelOf(screen)).toBeNull();
		});

		fireEvent.keyDown(input, { key: "Enter" });
		expect(typed).toEqual(["zz"]);
		expect(commits).toEqual(["zz"]);
	});
});

describe("Combobox async types", () => {
	test("options, rank and sync-only handlers do not compile with loadOptions", () => {
		const fake = loaderFake();
		render(() => (
			// @ts-expect-error — options and loadOptions are exclusive; the loader replaces the list
			<Combobox label="both" loadOptions={fake.load} options={people} value={null} onChange={noop} />
		));
		render(() => (
			// @ts-expect-error — rank is not allowed in async mode: the server order is kept
			<Combobox label="ranked" loadOptions={fake.load} value={null} onChange={noop} rank={graceRank} />
		));
		render(() => (
			// @ts-expect-error — a sync combobox takes no loader
			<Combobox label="sync" options={people} loadOptions={fake.load} value={null} onChange={noop} />
		));
		render(() => (
			// @ts-expect-error — onCommit belongs to free mode; the compiler rejects it on async select
			<Combobox label="select" loadOptions={fake.load} value={null} onChange={noop} onCommit={noop} />
		));
		render(() => (
			// @ts-expect-error — async select's value is the whole option, not the raw value
			<Combobox label="select" loadOptions={fake.load} value="grace" onChange={noop} />
		));
	});
});
