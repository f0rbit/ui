import { afterEach, describe, expect, test } from "bun:test";
import { createSignal } from "solid-js";
import { cleanup, fireEvent, flush, render, within } from "../../test/solid";
import { Modal, ModalBody } from "./modal";
import { DatePicker } from "./date-picker";

afterEach(cleanup);

const TODAY = "2026-12-14";

const panelOf = (screen: ReturnType<typeof render>) =>
	within(screen.baseElement).queryByRole<HTMLElement>("dialog", { name: "release date" });

const requirePanel = (screen: ReturnType<typeof render>): HTMLElement => {
	const panel = panelOf(screen);
	return panel as HTMLElement;
};

const triggerOf = (screen: ReturnType<typeof render>) => screen.getByRole("button", { name: "Open calendar" });

const inputOf = (screen: ReturnType<typeof render>): HTMLInputElement =>
	screen.container.querySelector<HTMLInputElement>(".date-picker-input") as HTMLInputElement;

const dayButton = (root: Element | Document, iso: string): HTMLButtonElement =>
	root.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`) as HTMLButtonElement;

function noopShowPopover(): void {}

describe("DatePicker caption", () => {
	test("the caption renders above the field and names the entry input, with no double label", () => {
		const screen = render(() => <DatePicker label="release date" today={TODAY} />);
		const caption = screen.container.querySelector(".field-caption");
		expect(caption?.textContent).toBe("release date");
		expect(screen.getByRole("textbox", { name: "release date" })).toBeTruthy();
		expect(screen.container.querySelector("label")).toBeNull();
	});

	test("hideLabel hides the caption but keeps the accessible name", () => {
		const screen = render(() => <DatePicker label="release date" today={TODAY} hideLabel />);
		expect(screen.container.querySelector(".field-caption")).toBeNull();
		expect(screen.getByRole("textbox", { name: "release date" })).toBeTruthy();
	});
});

describe("DatePicker", () => {
	test("opens the calendar panel and focuses the selected date", () => {
		const screen = render(() => <DatePicker label="release date" value="2026-12-18" today={TODAY} />);
		expect(inputOf(screen).value).toBe("2026-12-18");
		expect(inputOf(screen).placeholder).toBe("YYYY-MM-DD");
		expect(inputOf(screen).getAttribute("aria-expanded")).toBe("false");

		fireEvent.click(triggerOf(screen));
		const panel = requirePanel(screen);
		expect(inputOf(screen).getAttribute("aria-expanded")).toBe("true");
		expect(document.activeElement).toBe(dayButton(panel, "2026-12-18"));

		fireEvent.keyDown(dayButton(panel, "2026-12-18"), { key: "Escape" });
		expect(panelOf(screen)).toBeNull();
		expect(document.activeElement).toBe(triggerOf(screen));
	});

	test("with no value the panel focuses today", () => {
		const screen = render(() => <DatePicker label="release date" today={TODAY} />);
		fireEvent.click(triggerOf(screen));
		expect(document.activeElement).toBe(dayButton(requirePanel(screen), TODAY));
	});

	test("selecting a date reports it, closes the panel and returns focus to the trigger", () => {
		const picked: string[] = [];
		const screen = render(() => <DatePicker label="release date" today={TODAY} onChange={(iso) => picked.push(iso)} />);
		fireEvent.click(triggerOf(screen));
		fireEvent.click(dayButton(requirePanel(screen), "2026-12-21"));
		expect(picked).toEqual(["2026-12-21"]);
		expect(panelOf(screen)).toBeNull();
		expect(document.activeElement).toBe(triggerOf(screen));
		expect(inputOf(screen).value).toBe("2026-12-21");
	});

	test("Escape inside a Modal closes only the panel; the next Escape closes the Modal", () => {
		const [modalOpen, setModalOpen] = createSignal(false);
		const screen = render(() => (
			<>
				<button type="button" onClick={() => setModalOpen(true)}>
					open modal
				</button>
				<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
					<ModalBody>
						<DatePicker label="release date" today={TODAY} />
					</ModalBody>
				</Modal>
			</>
		));
		const base = within(screen.baseElement);
		fireEvent.click(base.getByRole("button", { name: "open modal" }));
		fireEvent.click(base.getByRole("button", { name: "Open calendar" }));
		const panel = requirePanel(screen);

		// From a focused day cell: the wrapper's native keydown listener holds it before Modal.
		fireEvent.keyDown(dayButton(panel, TODAY), { key: "Escape" });
		expect(panelOf(screen)).toBeNull();
		expect(document.querySelector("dialog")).not.toBeNull();

		fireEvent.keyDown(document, { key: "Escape" });
		expect(document.querySelector("dialog")).toBeNull();
	});

	test("an outside click closes the panel", () => {
		const screen = render(() => <DatePicker label="release date" today={TODAY} />);
		fireEvent.click(triggerOf(screen));
		expect(panelOf(screen)).not.toBeNull();

		fireEvent.pointerDown(document.body);
		expect(panelOf(screen)).toBeNull();
	});

	test("an invalid typed entry keeps the previous value on blur; a valid one commits", () => {
		const picked: string[] = [];
		const screen = render(() => (
			<DatePicker label="release date" value="2026-12-18" today={TODAY} onChange={(iso) => picked.push(iso)} />
		));
		const input = inputOf(screen);
		input.value = "garbage";
		fireEvent.blur(input);
		expect(input.value).toBe("2026-12-18");
		expect(picked).toEqual([]);

		input.value = "2026-12-24";
		fireEvent.blur(input);
		expect(picked).toEqual(["2026-12-24"]);
		expect(input.value).toBe("2026-12-24");
	});

	test("Enter commits a typed date without opening the panel", () => {
		const picked: string[] = [];
		const screen = render(() => <DatePicker label="release date" today={TODAY} onChange={(iso) => picked.push(iso)} />);
		const input = inputOf(screen);
		input.value = "2026-12-07";
		fireEvent.keyDown(input, { key: "Enter" });
		expect(picked).toEqual(["2026-12-07"]);
		expect(panelOf(screen)).toBeNull();
	});

	test("a typed date outside min/max is rejected like a malformed one", () => {
		const picked: string[] = [];
		const screen = render(() => (
			<DatePicker
				label="release date"
				value="2026-12-18"
				today={TODAY}
				max="2026-12-20"
				onChange={(iso) => picked.push(iso)}
			/>
		));
		const input = inputOf(screen);
		input.value = "2026-12-25";
		fireEvent.blur(input);
		expect(picked).toEqual([]);
		expect(input.value).toBe("2026-12-18");
	});

	test("the entry text follows an external value change (writable derived)", () => {
		const [value, setValue] = createSignal<string | null>("2026-12-18");
		const screen = render(() => <DatePicker label="release date" value={value()} today={TODAY} />);
		expect(inputOf(screen).value).toBe("2026-12-18");

		setValue("2027-01-05");
		flush();
		expect(inputOf(screen).value).toBe("2027-01-05");

		// null clears the field: the derived re-derives to "".
		setValue(null);
		flush();
		expect(inputOf(screen).value).toBe("");
	});

	test("paging months keeps data-side (keepSide)", async () => {
		const restoreHeight = window.innerHeight;
		const restoreWidth = window.innerWidth;
		window.innerHeight = 760;
		window.innerWidth = 800;

		// happy-dom 21 has no Popover API; patch it so anchorPanel takes the top-layer path.
		const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
		const hadShowPopover = "showPopover" in proto;
		proto.showPopover = noopShowPopover;

		// First placement: a 4-row month fits below (332px); a 6-row one (400px) would flip.
		let panel_height = 280;
		const screen = render(() => <DatePicker label="release date" value="2027-02-18" today={TODAY} />);
		const trigger = triggerOf(screen);
		// The panel anchors to the field wrapper (NumberInput recipe), not the trigger.
		const field = screen.container.querySelector<HTMLElement>(".date-picker-field");
		expect(field === null).toBe(false);
		(field as HTMLElement).getBoundingClientRect = () => new DOMRect(0, 410, 200, 10);
		fireEvent.click(trigger);
		const panel = requirePanel(screen);
		expect(panel.dataset.side).toBe("bottom");
		expect(panel.querySelectorAll('[role="gridcell"]').length).toBe(28);

		panel.getBoundingClientRect = () => new DOMRect(0, 0, 224, panel_height);

		// Page to March 2027: 5 rows in the grid, and the simulated panel grows past the space below.
		fireEvent.click(within(panel).getByRole("button", { name: "Next month" }));
		expect(panel.querySelectorAll('[role="gridcell"]').length).toBe(35);
		panel_height = 400;
		window.dispatchEvent(new Event("scroll"));
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(panel.dataset.side).toBe("bottom");

		// Inline cleanup, ordered: anchorPanel's teardown calls matches(":popover-open"), which
		// happy-dom cannot parse — the isConnected guard must short-circuit before it. The test
		// sits last in its file, so a failure skips only its own cleanup.
		if (!hadShowPopover) delete proto.showPopover;
		panel.remove();
		window.innerHeight = restoreHeight;
		window.innerWidth = restoreWidth;
	});
});
