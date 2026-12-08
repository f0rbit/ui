import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { Avatar, AvatarGroup, initials } from "./avatar";
import { Breadcrumb } from "./breadcrumb";
import { ListRow } from "./list-row";
import { ProgressRing } from "./progress-ring";
import { Skeleton } from "./skeleton";

afterEach(cleanup);

describe("ListRow", () => {
	test("href renders a link, onClick a button, both named by the title", () => {
		let clicks = 0;
		const screen = render(() => (
			<div>
				<ListRow title="deploy" subtitle="atomic-prod" href="/runs/1" selected />
				<ListRow
					title="rollback"
					onClick={() => {
						clicks++;
					}}
				/>
			</div>
		));
		const link = screen.getByRole("link", { name: "deploy" });
		expect(link.getAttribute("href")).toBe("/runs/1");
		expect(link.getAttribute("aria-current")).toBe("true");
		fireEvent.click(screen.getByRole("button", { name: "rollback" }));
		expect(clicks).toBe(1);
	});
});

describe("Breadcrumb", () => {
	test("labels the nav and marks the last item as the current page", () => {
		const screen = render(() => (
			<Breadcrumb
				items={[{ label: "e2e-outline", href: "/p" }, { label: "v2.5", href: "/p/v" }, { label: "canvas" }]}
			/>
		));
		expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeTruthy();
		expect(screen.getByText("canvas").getAttribute("aria-current")).toBe("page");
		expect(screen.getByRole("link", { name: "v2.5" }).getAttribute("aria-current")).toBeNull();
	});
});

describe("Avatar", () => {
	test("falls back to initials named by the person", () => {
		expect(initials("Tom Forbes")).toBe("TF");
		expect(initials("agent-1")).toBe("A1");
		const screen = render(() => <Avatar name="Tom Forbes" />);
		expect(screen.getByRole("img", { name: "Tom Forbes" }).textContent).toBe("TF");
	});

	test("AvatarGroup collapses the rest into +N", () => {
		const screen = render(() => (
			<AvatarGroup
				label="reviewers"
				max={2}
				items={[{ name: "Tom Forbes" }, { name: "agent-1" }, { name: "Ada" }, { name: "Bob" }]}
			/>
		));
		expect(screen.getByRole("group", { name: "reviewers" })).toBeTruthy();
		expect(screen.getByRole("img", { name: "2 more: Ada, Bob" }).textContent).toBe("+2");
	});
});

describe("ProgressRing", () => {
	test("exposes progressbar values", () => {
		const screen = render(() => <ProgressRing value={1} max={2} label="subtasks" />);
		const bar = screen.getByRole("progressbar", { name: "subtasks" });
		expect(bar.getAttribute("aria-valuenow")).toBe("1");
		expect(bar.getAttribute("aria-valuemin")).toBe("0");
		expect(bar.getAttribute("aria-valuemax")).toBe("2");
		expect(bar.getAttribute("aria-valuetext")).toBe("1 of 2");
	});

	test("turns success when complete unless a tone is given", () => {
		const screen = render(() => <ProgressRing value={1} label="done" />);
		expect(screen.getByRole("progressbar").classList.contains("progress-ring-success")).toBe(true);
	});
});

describe("Skeleton", () => {
	test("renders the requested lines as a busy status", () => {
		const screen = render(() => <Skeleton lines={3} />);
		const status = screen.getByRole("status", { name: "Loading" });
		expect(status.getAttribute("aria-busy")).toBe("true");
		expect(status.querySelectorAll(".skeleton-bar").length).toBe(3);
		expect(status.querySelectorAll(".skeleton-line-last").length).toBe(1);
	});
});
