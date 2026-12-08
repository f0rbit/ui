import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { Pagination, paginationItems } from "./pagination";

afterEach(cleanup);

describe("paginationItems", () => {
	test("collapses gaps into ellipses and fills single-page gaps", () => {
		expect(paginationItems(1, 1)).toEqual([1]);
		expect(paginationItems(1, 5)).toEqual([1, 2, "ellipsis", 5]);
		expect(paginationItems(3, 5)).toEqual([1, 2, 3, 4, 5]);
		expect(paginationItems(6, 12)).toEqual([1, "ellipsis", 5, 6, 7, "ellipsis", 12]);
		expect(paginationItems(1, 0)).toEqual([]);
	});
});

describe("Pagination", () => {
	test("buttons call onPageChange and mark the current page", () => {
		const pages: number[] = [];
		const screen = render(() => <Pagination page={2} pageCount={4} onPageChange={(p) => pages.push(p)} />);
		expect(screen.getByRole("navigation", { name: "Pagination" })).toBeTruthy();
		const current = screen.getByRole("button", { name: "Page 2, current page" });
		expect(current.getAttribute("aria-current")).toBe("page");
		fireEvent.click(screen.getByRole("button", { name: "Next page" }));
		fireEvent.click(screen.getByRole("button", { name: "Page 4" }));
		expect(pages).toEqual([3, 4]);
	});

	test("hrefFor renders links and disables prev on the first page", () => {
		const screen = render(() => <Pagination page={1} pageCount={3} hrefFor={(p) => `?page=${String(p)}`} />);
		expect(screen.getByRole("link", { name: "Page 3" }).getAttribute("href")).toBe("?page=3");
		expect(screen.queryByRole("link", { name: "Previous page" })).toBeNull();
		expect(screen.getByRole("link", { name: "Next page" }).getAttribute("href")).toBe("?page=2");
	});
});
