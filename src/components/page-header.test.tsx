import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "@solidjs/testing-library";
import { PageHeader } from "./page-header";

afterEach(cleanup);

describe("PageHeader", () => {
	test("actions sit in the row by default (aligned to the bottom line)", () => {
		const screen = render(() => <PageHeader title="runs" description="all of them" actions={<button>new</button>} />);
		const actions = screen.getByRole("button", { name: "new" }).parentElement;
		expect(actions?.parentElement?.className).toBe("page-header-row");
		expect(actions?.classList.contains("page-header-actions-inline")).toBe(false);
	});

	test('actionsAlign="center" puts the actions on the title row', () => {
		const screen = render(() => (
			<PageHeader title="runs" description="all of them" actionsAlign="center" actions={<button>new</button>} />
		));
		const actions = screen.getByRole("button", { name: "new" }).parentElement;
		expect(actions?.classList.contains("page-header-actions-inline")).toBe(true);
		expect(actions?.parentElement?.className).toBe("page-header-heading");
		expect(screen.getAllByRole("button")).toHaveLength(1);
	});

	test('actionsAlign="start" tops the actions', () => {
		const screen = render(() => <PageHeader title="runs" actionsAlign="start" actions={<button>new</button>} />);
		const row = screen.getByRole("button", { name: "new" }).parentElement?.parentElement;
		expect(row?.className).toBe("page-header-row page-header-row-start");
	});
});
