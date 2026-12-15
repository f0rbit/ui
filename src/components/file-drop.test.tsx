import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { FileDrop, partitionFiles, type FileRejection } from "./file-drop";

afterEach(cleanup);

const noop = () => undefined;

const file = (name: string, type: string, size = 10) => new File(["x".repeat(size)], name, { type });

const q = (container: HTMLElement, selector: string) => {
	const el = container.querySelector(selector);
	expect(el).toBeInstanceOf(HTMLElement);
	return el as HTMLElement;
};

const labelOf = (container: HTMLElement) => q(container, "label.file-drop");

const buttonOf = (container: HTMLElement) => q(container, ".file-drop-button");

const hintOf = (container: HTMLElement) => q(container, ".file-drop-hint");

const inputOf = (container: HTMLElement) => {
	const el = container.querySelector<HTMLInputElement>("input[type=file]");
	expect(el).toBeInstanceOf(HTMLInputElement);
	return el as HTMLInputElement;
};

const dragEventInit = (files?: File[]) => ({
	dataTransfer: { types: ["Files"], files: files ?? [] },
});

describe("partitionFiles", () => {
	test("accepts image/* and rejects other types", () => {
		const png = file("a.png", "image/png");
		const txt = file("b.txt", "text/plain");
		const { accepted, rejected } = partitionFiles([png, txt], { accept: "image/*" });
		expect(accepted).toEqual([png]);
		expect(rejected).toEqual([{ file: txt, reason: "type" }]);
	});

	test("matches accept by extension, case-insensitively", () => {
		const csv = file("a.CSV", "text/csv");
		const txt = file("b.txt", "text/plain");
		const { accepted, rejected } = partitionFiles([csv, txt], { accept: ".csv" });
		expect(accepted).toEqual([csv]);
		expect(rejected.map((entry) => entry.reason)).toEqual(["type"]);
	});

	test("size boundary: a file exactly maxSize is accepted, one byte more is rejected", () => {
		const exact = file("a.csv", "text/csv", 10);
		const big = file("b.csv", "text/csv", 11);
		const { accepted, rejected } = partitionFiles([exact, big], { maxSize: 10 });
		expect(accepted).toEqual([exact]);
		expect(rejected).toEqual([{ file: big, reason: "size" }]);
	});

	test("count overflow rejects files past maxFiles with reason count", () => {
		const files = [file("a.csv", "text/csv"), file("b.csv", "text/csv"), file("c.csv", "text/csv")];
		const { accepted, rejected } = partitionFiles(files, { maxFiles: 2 });
		expect(accepted).toEqual(files.slice(0, 2));
		expect(rejected.map((entry) => entry.reason)).toEqual(["count"]);
		expect(rejected.at(0)?.file).toBe(files.at(2));
	});

	test("no constraints accepts everything", () => {
		const files = [file("a.csv", "text/csv"), file("b.bin", "")];
		const { accepted, rejected } = partitionFiles(files, {});
		expect(accepted).toEqual(files);
		expect(rejected).toEqual([]);
	});
});

describe("FileDrop", () => {
	test("renders the row: hidden input (only focusable), button span, hint as live region", () => {
		const screen = render(() => <FileDrop onFiles={noop} hint="or drop .csv here · up to 10 MB" />);
		const input = inputOf(screen.container);
		const button = buttonOf(screen.container);
		const hint = hintOf(screen.container);
		expect(button.textContent).toBe("Choose files");
		expect(button.tagName).toBe("SPAN");
		expect(hint.textContent).toBe("or drop .csv here · up to 10 MB");
		expect(hint.getAttribute("aria-live")).toBe("polite");
		expect(input.getAttribute("aria-label")).toBe("Choose files");
		expect(input.getAttribute("aria-describedby")).toBe(hint.id);
		expect(screen.container.querySelectorAll("button, [tabindex]").length).toBe(0);
		input.focus();
		expect(document.activeElement).toBe(input);
		// sibling rule: .file-drop-input:focus-visible + .file-drop-button rings the button
		expect(button.previousElementSibling).toBe(input);
	});

	test("accept and multiple reach the native input", () => {
		const screen = render(() => <FileDrop onFiles={noop} accept=".csv,image/*" multiple />);
		const input = inputOf(screen.container);
		expect(input.accept).toBe(".csv,image/*");
		expect(input.multiple).toBe(true);
	});

	test("data-dragging latches across child elements via a depth counter", () => {
		const screen = render(() => <FileDrop onFiles={noop} />);
		const label = labelOf(screen.container);
		const button = buttonOf(screen.container);
		expect(label.hasAttribute("data-dragging")).toBe(false);
		fireEvent.dragEnter(label, dragEventInit());
		expect(label.hasAttribute("data-dragging")).toBe(true);
		fireEvent.dragEnter(button, dragEventInit());
		fireEvent.dragLeave(label, dragEventInit());
		// still over the child span: the depth counter keeps the row boxed
		expect(label.hasAttribute("data-dragging")).toBe(true);
		fireEvent.dragLeave(button, dragEventInit());
		expect(label.hasAttribute("data-dragging")).toBe(false);
	});

	test("a non-file drag never boxes the row", () => {
		const screen = render(() => <FileDrop onFiles={noop} />);
		const label = labelOf(screen.container);
		fireEvent.dragEnter(label, { dataTransfer: { types: ["text/plain"] } });
		fireEvent.dragOver(label, { dataTransfer: { types: ["text/plain"] } });
		expect(label.hasAttribute("data-dragging")).toBe(false);
	});

	test("dropHint replaces hint in the live region while dragging", () => {
		const screen = render(() => (
			<FileDrop onFiles={noop} hint="or drop .csv here · up to 10 MB" dropHint="release to import" />
		));
		const label = labelOf(screen.container);
		const hint = hintOf(screen.container);
		expect(hint.textContent).toBe("or drop .csv here · up to 10 MB");
		fireEvent.dragEnter(label, dragEventInit());
		expect(hint.textContent).toBe("release to import");
		fireEvent.dragLeave(label, dragEventInit());
		expect(hint.textContent).toBe("or drop .csv here · up to 10 MB");
	});

	test("default dropHint shows while dragging without one", () => {
		const screen = render(() => <FileDrop onFiles={noop} />);
		const label = labelOf(screen.container);
		const hint = hintOf(screen.container);
		fireEvent.dragEnter(label, dragEventInit());
		expect(hint.textContent).toBe("release to import");
	});

	test("drop validates and reports accepted and rejected files, then unboxes", () => {
		const seen: Array<{ accepted: File[]; rejected: FileRejection[] }> = [];
		const screen = render(() => (
			<FileDrop onFiles={(accepted, rejected) => seen.push({ accepted, rejected })} accept="image/*" maxSize={100} />
		));
		const label = labelOf(screen.container);
		const png = file("a.png", "image/png");
		const big = file("b.png", "image/png", 101);
		fireEvent.dragEnter(label, dragEventInit());
		fireEvent.drop(label, dragEventInit([png, big]));
		expect(seen).toEqual([{ accepted: [png], rejected: [{ file: big, reason: "size" }] }]);
		expect(label.hasAttribute("data-dragging")).toBe(false);
	});

	test("choosing files through the picker reports them and resets the input", () => {
		const seen: Array<{ accepted: File[]; rejected: FileRejection[] }> = [];
		const screen = render(() => (
			<FileDrop onFiles={(accepted, rejected) => seen.push({ accepted, rejected })} maxFiles={1} />
		));
		const input = inputOf(screen.container);
		const csv = file("a.csv", "text/csv");
		const txt = file("b.txt", "text/plain");
		Object.defineProperty(input, "files", { value: [csv, txt], configurable: true });
		fireEvent.change(input);
		expect(seen).toEqual([{ accepted: [csv], rejected: [{ file: txt, reason: "count" }] }]);
		expect(input.value).toBe("");
	});

	test("disabled: the input is disabled and drag events are ignored", () => {
		const seen: File[][] = [];
		const screen = render(() => <FileDrop onFiles={(accepted) => seen.push(accepted)} disabled />);
		const label = labelOf(screen.container);
		const input = inputOf(screen.container);
		expect(label.className).toContain("file-drop-disabled");
		expect(input.disabled).toBe(true);
		fireEvent.dragEnter(label, dragEventInit());
		expect(label.hasAttribute("data-dragging")).toBe(false);
		fireEvent.drop(label, dragEventInit([file("a.csv", "text/csv")]));
		expect(seen).toEqual([]);
	});

	test("a Files drag over the page outside the row never boxes the row (no window reveal)", () => {
		const seen: File[][] = [];
		const screen = render(() => <FileDrop onFiles={(accepted) => seen.push(accepted)} />);
		const label = labelOf(screen.container);
		const elsewhere = document.createElement("div");
		document.body.append(elsewhere);
		fireEvent.dragEnter(elsewhere, dragEventInit());
		fireEvent.dragOver(elsewhere, dragEventInit());
		fireEvent.dragEnter(document, dragEventInit());
		expect(label.hasAttribute("data-dragging")).toBe(false);
		expect(seen).toEqual([]);
		elsewhere.remove();
	});
});
