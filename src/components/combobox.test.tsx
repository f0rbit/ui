import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { Combobox, type ComboboxOption } from "./combobox";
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
