import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "@solidjs/testing-library";
import { ListRow, ListRowGroup } from "./list-row";

afterEach(cleanup);

describe("ListRow", () => {
	test("renders a plain title inside a label span", () => {
		const screen = render(() => <ListRow title="Plain row" />);
		const label = screen.getByText("Plain row");
		expect(label.classList.contains("list-row-label")).toBe(true);
		expect(label.closest(".list-row-action")).toBeNull();
	});

	test("keeps a href title unwrapped", () => {
		const screen = render(() => <ListRow title="Linked" href="/runs/1" />);
		const link = screen.getByText("Linked");
		expect(link.tagName).toBe("A");
		expect(link.classList.contains("list-row-action")).toBe(true);
		expect(link.classList.contains("list-row-label")).toBe(false);
	});

	test("keeps a onClick title unwrapped", () => {
		const screen = render(() => <ListRow title="Click me" onClick={() => undefined} />);
		const button = screen.getByText("Click me");
		expect(button.tagName).toBe("BUTTON");
		expect(button.classList.contains("list-row-action")).toBe(true);
		expect(button.classList.contains("list-row-label")).toBe(false);
	});

	test("omits the layout data attributes by default", () => {
		const screen = render(() => <ListRow title="Default row" />);
		const row = screen.getByText("Default row").closest(".list-row");
		expect(row?.hasAttribute("data-title-lines")).toBe(false);
		expect(row?.hasAttribute("data-leading")).toBe(false);
		expect(row?.hasAttribute("data-trailing")).toBe(false);
	});

	test("renders the layout data attributes when passed", () => {
		const screen = render(() => (
			<ListRow title="Clamped" titleLines={2} leadingAlign="first-line" trailingAlign="start" />
		));
		const row = screen.getByText("Clamped").closest(".list-row");
		expect(row?.getAttribute("data-title-lines")).toBe("2");
		expect(row?.getAttribute("data-leading")).toBe("first-line");
		expect(row?.getAttribute("data-trailing")).toBe("start");
	});
});

describe("ListRowGroup", () => {
	test("renders its children in a group wrapper", () => {
		const screen = render(() => (
			<ListRowGroup>
				<div>
					<ListRow title="Row one" />
				</div>
				<div>
					<ListRow title="Row two" />
				</div>
			</ListRowGroup>
		));
		const group = screen.getByText("Row one").closest(".list-row-group");
		expect(group).not.toBeNull();
		expect(group?.children.length).toBe(2);
	});

	test("forwards class and attributes", () => {
		const screen = render(() => (
			<ListRowGroup class="demo-group" id="group-1" data-testid="group">
				<ListRow title="Only row" />
			</ListRowGroup>
		));
		const group = screen.getByText("Only row").closest(".list-row-group");
		expect(group?.classList.contains("demo-group")).toBe(true);
		expect(group?.getAttribute("id")).toBe("group-1");
		expect(group?.getAttribute("data-testid")).toBe("group");
	});
});
