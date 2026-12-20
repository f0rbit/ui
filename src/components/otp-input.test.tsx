import { afterEach, describe, expect, test } from "bun:test";
import { createSignal } from "solid-js";
import { cleanup, fireEvent, render } from "../../test/solid";
import { OtpInput } from "./otp-input";

afterEach(cleanup);

const inputOf = (container: HTMLElement) => {
	const el = container.querySelector<HTMLInputElement>(".otp-input-field");
	expect(el).toBeInstanceOf(HTMLInputElement);
	return el as HTMLInputElement;
};

const slotTexts = (container: HTMLElement) =>
	[...container.querySelectorAll(".otp-input-slot")].map((slot) => slot.textContent);

const type = (input: HTMLInputElement, text: string) => {
	input.value = text;
	input.setSelectionRange(text.length, text.length);
	fireEvent.input(input);
};

const paste = (input: HTMLInputElement, text: string) => {
	const event = new Event("paste", { bubbles: true, cancelable: true });
	Object.defineProperty(event, "clipboardData", { value: { getData: () => text } });
	fireEvent(input, event);
	return event;
};

describe("OtpInput rendering", () => {
	test("one real input with one-time-code autofill, numeric keypad and a length cap", () => {
		const screen = render(() => <OtpInput label="Verification code" />);
		const input = inputOf(screen.container);
		expect(input.getAttribute("autocomplete")).toBe("one-time-code");
		expect(input.getAttribute("inputmode")).toBe("numeric");
		expect(input.getAttribute("pattern")).toBe("[0-9]*");
		expect(input.getAttribute("maxlength")).toBe("6");
		expect(input.getAttribute("aria-label")).toBe("Verification code");
		expect(screen.container.querySelectorAll("input").length).toBe(1);
	});

	test("draws joined groups with one separator between them; the slots are aria-hidden", () => {
		const screen = render(() => <OtpInput label="code" defaultValue="4829" />);
		expect(screen.container.querySelectorAll(".otp-input-group").length).toBe(2);
		expect(screen.container.querySelectorAll(".otp-input-sep").length).toBe(1);
		expect(slotTexts(screen.container)).toEqual(["4", "8", "2", "9", "", ""]);
		expect(screen.container.querySelector(".otp-input-slots")?.getAttribute("aria-hidden")).toBe("true");
	});

	test("groups [4] is one group of 4 with no separator and maxlength 4", () => {
		const screen = render(() => <OtpInput label="pin" groups={[4]} />);
		expect(screen.container.querySelectorAll(".otp-input-slot").length).toBe(4);
		expect(screen.container.querySelectorAll(".otp-input-sep").length).toBe(0);
		expect(inputOf(screen.container).getAttribute("maxlength")).toBe("4");
	});

	test("alphanumeric switches the keypad and pattern", () => {
		const screen = render(() => <OtpInput label="code" charset="alphanumeric" />);
		const input = inputOf(screen.container);
		expect(input.getAttribute("inputmode")).toBe("text");
		expect(input.getAttribute("pattern")).toBe("[A-Za-z0-9]*");
	});

	test("error sets aria-invalid and the error class; consumers link the message with aria-describedby", () => {
		const screen = render(() => (
			<>
				<OtpInput label="code" error aria-describedby="otp-msg" />
				<span id="otp-msg">That code didn't match.</span>
			</>
		));
		const input = inputOf(screen.container);
		expect(input.getAttribute("aria-invalid")).toBe("true");
		expect(input.getAttribute("aria-describedby")).toBe("otp-msg");
		expect(screen.container.querySelector(".otp-input-box.otp-input-error") === null).toBe(false);
		expect(screen.container.querySelector("#otp-msg")?.textContent).toBe("That code didn't match.");
	});

	test("without error there is no aria-invalid", () => {
		const screen = render(() => <OtpInput label="code" />);
		expect(inputOf(screen.container).hasAttribute("aria-invalid")).toBe(false);
	});

	test("the caption names the input; hideLabel keeps the accessible name", () => {
		const shown = render(() => <OtpInput label="Verification code" />);
		expect(shown.container.querySelector(".field-caption")?.textContent).toBe("Verification code");
		expect(shown.getByRole("textbox", { name: "Verification code" }) instanceof HTMLInputElement).toBe(true);
		cleanup();
		const hidden = render(() => <OtpInput label="Verification code" hideLabel />);
		expect(hidden.container.querySelector(".field-caption") === null).toBe(true);
		expect(hidden.getByRole("textbox", { name: "Verification code" }) instanceof HTMLInputElement).toBe(true);
	});

	test("the input is never hidden from layout, and the slots never take focus", () => {
		const screen = render(() => <OtpInput label="code" />);
		const input = inputOf(screen.container);
		expect(input.hidden).toBe(false);
		expect(input.tabIndex).toBe(0);
		expect(
			[...screen.container.querySelectorAll(".otp-input-slot")].every((slot) => !slot.hasAttribute("tabindex")),
		).toBe(true);
	});
});

describe("OtpInput typing", () => {
	test("typing filters through sanitize and reports the value", () => {
		const values: string[] = [];
		const screen = render(() => <OtpInput label="code" onValueChange={(value) => values.push(value)} />);
		const input = inputOf(screen.container);
		type(input, "4");
		type(input, "4a");
		expect(input.value).toBe("4");
		type(input, "48");
		expect(values).toEqual(["4", "48"]);
		expect(slotTexts(screen.container)).toEqual(["4", "8", "", "", "", ""]);
	});

	test("alphanumeric uppercases", () => {
		const screen = render(() => <OtpInput label="code" charset="alphanumeric" groups={[4]} />);
		type(inputOf(screen.container), "a1-b");
		expect(slotTexts(screen.container)).toEqual(["A", "1", "B", ""]);
	});

	test("the focused slot at the append position is active and shows the caret", () => {
		const screen = render(() => <OtpInput label="code" defaultValue="4829" />);
		const input = inputOf(screen.container);
		expect(screen.container.querySelector("[data-active]") === null).toBe(true);
		input.focus();
		fireEvent.focus(input);
		const slots = [...screen.container.querySelectorAll(".otp-input-slot")];
		expect(slots.map((slot) => slot.hasAttribute("data-active"))).toEqual([false, false, false, false, true, false]);
		expect(slots.at(4)?.querySelector(".otp-input-caret") === null).toBe(false);
		expect(screen.container.querySelectorAll(".otp-input-caret").length).toBe(1);
		fireEvent.blur(input);
		expect(screen.container.querySelector("[data-active]") === null).toBe(true);
	});

	test("a caret inside the code becomes a 1-character selection so typing overwrites that slot", () => {
		const screen = render(() => <OtpInput label="code" defaultValue="4829" />);
		const input = inputOf(screen.container);
		input.focus();
		fireEvent.focus(input);
		input.setSelectionRange(1, 1);
		fireEvent.select(input);
		expect([input.selectionStart, input.selectionEnd]).toEqual([1, 2]);
		const slots = [...screen.container.querySelectorAll(".otp-input-slot")];
		expect(slots.map((slot) => slot.hasAttribute("data-active"))).toEqual([false, true, false, false, false, false]);
		expect(screen.container.querySelectorAll(".otp-input-caret").length).toBe(0);
	});

	test("arrow keys move one slot at a time instead of getting stuck on the selected character", () => {
		const screen = render(() => <OtpInput label="code" defaultValue="4829" />);
		const input = inputOf(screen.container);
		input.focus();
		fireEvent.focus(input);
		fireEvent.keyDown(input, { key: "ArrowLeft" });
		expect([input.selectionStart, input.selectionEnd]).toEqual([3, 4]);
		fireEvent.keyDown(input, { key: "ArrowLeft" });
		expect([input.selectionStart, input.selectionEnd]).toEqual([2, 3]);
		fireEvent.keyDown(input, { key: "ArrowRight" });
		expect([input.selectionStart, input.selectionEnd]).toEqual([3, 4]);
		fireEvent.keyDown(input, { key: "End" });
		expect([input.selectionStart, input.selectionEnd]).toEqual([4, 4]);
		fireEvent.keyDown(input, { key: "Home" });
		expect([input.selectionStart, input.selectionEnd]).toEqual([0, 1]);
	});
});

describe("OtpInput paste", () => {
	test("paste calls preventDefault and inserts the sanitised text", () => {
		const values: string[] = [];
		const screen = render(() => <OtpInput label="code" onValueChange={(value) => values.push(value)} />);
		const input = inputOf(screen.container);
		const event = paste(input, "123 456");
		expect(event.defaultPrevented).toBe(true);
		expect(input.value).toBe("123456");
		expect(values).toEqual(["123456"]);
		expect(slotTexts(screen.container)).toEqual(["1", "2", "3", "4", "5", "6"]);
	});

	test("a paste into the middle of a half-filled code replaces the selection and clips to the length", () => {
		const screen = render(() => <OtpInput label="code" defaultValue="1234" />);
		const input = inputOf(screen.container);
		input.setSelectionRange(2, 2);
		paste(input, "5-6-7-8");
		expect(input.value).toBe("125678");
	});

	test("a paste of non-characters changes nothing", () => {
		const screen = render(() => <OtpInput label="code" defaultValue="12" />);
		const input = inputOf(screen.container);
		input.setSelectionRange(2, 2);
		paste(input, "abc");
		expect(input.value).toBe("12");
	});
});

describe("OtpInput onComplete", () => {
	test("fires once on reaching full, again after an edit back to full, never on mount", () => {
		const completed: string[] = [];
		const screen = render(() => (
			<OtpInput label="code" defaultValue="123456" onComplete={(code) => completed.push(code)} />
		));
		const input = inputOf(screen.container);
		expect(completed).toEqual([]);
		type(input, "12345");
		expect(completed).toEqual([]);
		type(input, "123459");
		expect(completed).toEqual(["123459"]);
		type(input, "12345");
		type(input, "123450");
		expect(completed).toEqual(["123459", "123450"]);
	});

	test("a paste that fills the code completes it once", () => {
		const completed: string[] = [];
		const screen = render(() => <OtpInput label="code" onComplete={(code) => completed.push(code)} />);
		paste(inputOf(screen.container), "123 456");
		expect(completed).toEqual(["123456"]);
	});
});

describe("OtpInput controlled value", () => {
	test("a controlled value follows the parent and passes the diagnostics gate", () => {
		const [code, setCode] = createSignal("12");
		const screen = render(() => <OtpInput label="code" value={code()} onValueChange={setCode} />);
		const input = inputOf(screen.container);
		expect(input.value).toBe("12");
		type(input, "123");
		expect(code()).toBe("123");
		expect(slotTexts(screen.container)).toEqual(["1", "2", "3", "", "", ""]);
	});

	test("error follows the parent's state as the code is edited", () => {
		const [code, setCode] = createSignal("123456");
		const screen = render(() => (
			<OtpInput label="code" value={code()} onValueChange={setCode} error={code() === "123456"} />
		));
		const input = inputOf(screen.container);
		expect(input.getAttribute("aria-invalid")).toBe("true");
		type(input, "12345");
		expect(code()).toBe("12345");
		expect(input.hasAttribute("aria-invalid")).toBe(false);
	});

	test("a parent that ignores an edit snaps the input and slots back at once", () => {
		const screen = render(() => <OtpInput label="code" value="12" onValueChange={() => undefined} />);
		const input = inputOf(screen.container);
		type(input, "123");
		expect(input.value).toBe("12");
		expect(slotTexts(screen.container)).toEqual(["1", "2", "", "", "", ""]);
	});

	test("a value longer than the code or with stray characters is cleaned for display", () => {
		const screen = render(() => <OtpInput label="code" value="12-34 5678" onValueChange={() => undefined} />);
		expect(slotTexts(screen.container)).toEqual(["1", "2", "3", "4", "5", "6"]);
	});
});
