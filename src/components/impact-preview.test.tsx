import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, createRoot, fireEvent, flush, render } from "../../test/solid";
import { createSignal } from "solid-js";
import { ImpactPreview, type ImpactMember, type ImpactPreviewProps } from "./impact-preview";

afterEach(cleanup);

const person = (name: string, extra: Partial<ImpactMember> = {}): ImpactMember => ({
	id: name.toLowerCase().replaceAll(" ", "-"),
	name,
	...extra,
});

const ADDED = ["Aiko Tanaka", "Ben Carter", "Chloé Martin", "Dev Patel", "Elif Yılmaz", "Felix Braun", "Grace Liu"];

const props = (extra: Partial<ImpactPreviewProps> = {}): ImpactPreviewProps => ({
	label: "access · billing-api",
	removed: [person("Kai Brennan", { detail: "2 open reviews", role: "guest" })],
	added: ADDED.map((name) => person(name, { role: "developer" })),
	unchanged: ["Priya Raman", "Jonas Weber"].map((name) => person(name)),
	unchangedSummary: "Platform team",
	...extra,
});

const renderPreview = (extra: Partial<ImpactPreviewProps> = {}) => {
	const screen = render(() => <ImpactPreview {...props(extra)} />);
	return screen.container;
};

const lines = (container: HTMLElement): HTMLElement[] => [
	...container.querySelectorAll<HTMLElement>(".impact-preview-lines > li"),
];

const folds = (container: HTMLElement): HTMLButtonElement[] => [
	...container.querySelectorAll<HTMLButtonElement>(".impact-preview-fold-btn"),
];

describe("ImpactPreview", () => {
	test("renders the removed line, 4 added lines and two folds with DiffView's tone classes", () => {
		const container = renderPreview();
		const root = container.firstElementChild as HTMLElement;
		const rows = lines(container);
		expect(root.classList.contains("diff-surface")).toBe(true);
		expect(root.getAttribute("aria-label")).toBe("access · billing-api");
		expect(rows.map((row) => row.className.replace("impact-preview-line ", ""))).toEqual([
			"diff-line-removed",
			"diff-line-added",
			"diff-line-added",
			"diff-line-added",
			"diff-line-added",
			"impact-preview-fold diff-line-fold",
			"impact-preview-fold diff-line-fold",
		]);
		expect(rows.at(0)?.querySelector(".impact-preview-gutter")?.textContent).toBe("−");
		expect(rows.at(1)?.querySelector(".impact-preview-gutter")?.textContent).toBe("+");
		expect(rows.at(5)?.querySelector(".impact-preview-gutter")?.textContent).toBe("⋯");
	});

	test("every person's line starts with an sr-only prefix and the gutter is aria-hidden", () => {
		const container = renderPreview();
		const prefixes = lines(container)
			.slice(0, 5)
			.map((row) => row.querySelector(".sr-only")?.textContent);
		expect(prefixes).toEqual([
			"loses access: ",
			"gains access: ",
			"gains access: ",
			"gains access: ",
			"gains access: ",
		]);
		expect(
			lines(container)
				.slice(0, 5)
				.every((row) => row.querySelector(".impact-preview-gutter")?.getAttribute("aria-hidden") === "true"),
		).toBe(true);
	});

	test("the detail and role sit in the dim colour, never opacity", () => {
		const container = renderPreview();
		const first = lines(container).at(0) as HTMLElement;
		expect(first.querySelector(".impact-preview-text .impact-preview-dim")?.textContent).toBe(" · 2 open reviews");
		expect(first.querySelector(".impact-preview-role")?.textContent).toBe("guest");
		expect(first.querySelector(".impact-preview-role")?.classList.contains("impact-preview-dim")).toBe(true);
	});

	test("the header reads the counts visibly and the plural summary to a screen reader", () => {
		const container = renderPreview();
		const header = container.querySelector(".impact-preview-header") as HTMLElement;
		expect(header.querySelector(".sr-only")?.textContent).toBe("1 loses access, 7 gain access, 2 unchanged");
		const stats = header.querySelector(".impact-preview-stats") as HTMLElement;
		expect(stats.getAttribute("aria-hidden")).toBe("true");
		expect(stats.textContent).toBe("−1+72 unchanged");
	});

	test("a zero group is omitted from the header", () => {
		const container = renderPreview({ removed: [], unchanged: [] });
		const header = container.querySelector(".impact-preview-header") as HTMLElement;
		expect(header.querySelector(".sr-only")?.textContent).toBe("7 gain access");
		expect(header.querySelector(".impact-preview-stat-removed")).toBeNull();
		expect(header.querySelector(".impact-preview-stats")?.textContent).toBe("+7");
		expect(folds(container).map((button) => button.textContent)).toEqual([
			"⋯3 more gaining access · Elif Yılmaz, Felix Braun, Grace Liuexpand",
		]);
	});

	test("toggling the added fold flips aria-expanded and inserts the hidden lines after the same button", () => {
		const container = renderPreview();
		const button = folds(container).at(0) as HTMLButtonElement;
		expect(button.getAttribute("aria-expanded")).toBe("false");
		expect(button.getAttribute("aria-controls")).toBe(container.querySelector(".impact-preview-lines")?.id ?? "");
		expect(button.querySelector(".impact-preview-role")?.textContent).toBe("expand");
		fireEvent.click(button);
		const after = folds(container).at(0) as HTMLButtonElement;
		expect(after === button).toBe(true);
		expect(after.getAttribute("aria-expanded")).toBe("true");
		expect(after.querySelector(".impact-preview-role")?.textContent).toBe("collapse");
		const rows = lines(container);
		expect(rows.length).toBe(5 + 1 + 3 + 1);
		expect(
			rows
				.slice(6, 9)
				.map((row) => row.querySelector(".impact-preview-text")?.textContent.replace("gains access: ", "")),
		).toEqual(["Elif Yılmaz", "Felix Braun", "Grace Liu"]);
		fireEvent.click(after);
		expect(lines(container).length).toBe(7);
		expect((folds(container).at(0) as HTMLButtonElement).getAttribute("aria-expanded")).toBe("false");
	});

	test("the unchanged fold opens independently of the added fold", () => {
		const container = renderPreview();
		fireEvent.click(folds(container).at(1) as HTMLButtonElement);
		const rows = lines(container);
		expect(rows.length).toBe(9);
		expect(rows.slice(7).map((row) => row.querySelector(".sr-only")?.textContent)).toEqual([
			"unchanged: ",
			"unchanged: ",
		]);
		expect(folds(container).map((button) => button.getAttribute("aria-expanded"))).toEqual(["false", "true"]);
	});

	test("the fold's accessible text is the row text plus expand", () => {
		const container = renderPreview();
		expect(folds(container).map((button) => button.textContent)).toEqual([
			"⋯3 more gaining access · Elif Yılmaz, Felix Braun, Grace Liuexpand",
			"2 unchanged · Platform teamexpand",
		]);
	});

	test("text overrides reach the prefixes, the folds and the buttons", () => {
		const container = renderPreview({
			text: { removed: "verliert Zugriff", foldUnchanged: (count) => `${String(count)} bleiben`, expand: "mehr" },
		});
		expect(lines(container).at(0)?.querySelector(".sr-only")?.textContent).toBe("verliert Zugriff: ");
		expect(folds(container).at(1)?.textContent).toBe("2 bleibenmehr");
	});

	test("addedVisible changes how many added people are listed", () => {
		const container = renderPreview({ addedVisible: 7 });
		expect(lines(container).length).toBe(1 + 7 + 1);
		expect(folds(container).length).toBe(1);
	});

	test("changing the people updates the rows and keeps an open fold open", () => {
		const [added, setAdded] = createRoot(() =>
			createSignal<readonly ImpactMember[]>(props().added, { ownedWrite: true }),
		);
		const container = render(() => <ImpactPreview {...props()} added={added()} />).container;
		fireEvent.click(folds(container).at(0) as HTMLButtonElement);
		setAdded(ADDED.slice(0, 6).map((name) => person(name)));
		flush();
		expect(folds(container).at(0)?.getAttribute("aria-expanded")).toBe("true");
		expect(lines(container).length).toBe(1 + 4 + 1 + 2 + 1);
		expect(container.querySelector(".impact-preview-stat-added")?.textContent).toBe("+6");
	});
});
