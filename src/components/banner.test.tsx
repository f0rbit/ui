import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "../../test/solid";
import { Banner, type BannerTone } from "./banner";
import { Button } from "./button";

afterEach(cleanup);

const TONES: BannerTone[] = ["info", "success", "warning", "error", "neutral"];

describe("Banner", () => {
	test.each(TONES)("sets the %s tone variables", (tone) => {
		const screen = render(() => (
			<Banner tone={tone} title="heads up" data-testid="banner">
				body
			</Banner>
		));
		const banner = screen.getByTestId("banner");
		expect(banner.style.getPropertyValue("--tone-fg")).toBe(`var(--${tone}-fg)`);
		expect(banner.style.getPropertyValue("--btn-tone")).toBe(`var(--${tone}-fg)`);
		expect(banner.style.getPropertyValue("--tone-body")).toBe(
			`color-mix(in oklab, var(--${tone}-fg) 70%, var(--fg-muted))`,
		);
		expect(banner.classList.contains(`banner-${tone}`)).toBe(true);
	});

	test("uses role=alert for warning and error, status otherwise", () => {
		const screen = render(() => (
			<>
				<Banner tone="error" title="failed" />
				<Banner tone="info" title="baking" />
			</>
		));
		expect(screen.getByRole("alert").textContent).toContain("failed");
		expect(screen.getByRole("status").textContent).toContain("baking");
	});

	test.each(TONES)("every %s banner keeps its icon when several share a tone", (tone) => {
		const screen = render(() => (
			<>
				<Banner tone={tone} title="one" />
				<Banner tone={tone} title="two" />
			</>
		));
		const counts = [...screen.container.querySelectorAll(".banner-icon")].map((icon) => icon.children.length);
		expect(counts.length).toBe(2);
		expect(counts.every((count) => count > 0)).toBe(true);
	});

	test("renders no dismiss button without onDismiss", () => {
		const screen = render(() => <Banner tone="warning" title="CI never reported back" />);
		expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
	});

	test("renders a dismiss button that calls onDismiss", () => {
		let dismissed = 0;
		const screen = render(() => <Banner tone="warning" title="CI never reported back" onDismiss={() => dismissed++} />);
		fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
		expect(dismissed).toBe(1);
	});

	test("stacks actions onto a bottom row when there are three or more", () => {
		const screen = render(() => (
			<>
				<Banner
					tone="info"
					title="two"
					data-testid="two"
					actions={[<Button variant="primary">a</Button>, <Button variant="ghost">b</Button>]}
				/>
				<Banner
					tone="info"
					title="three"
					data-testid="three"
					actions={[
						<Button variant="primary">a</Button>,
						<Button variant="ghost">b</Button>,
						<Button variant="ghost">c</Button>,
					]}
				/>
			</>
		));
		expect(screen.getByTestId("two").classList.contains("banner-stacked")).toBe(false);
		expect(screen.getByTestId("three").classList.contains("banner-stacked")).toBe(true);
	});
});
