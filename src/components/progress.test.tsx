import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "@solidjs/testing-library";
import { Meter, Progress, meterTone, progressValue, type ProgressProps } from "./progress";

afterEach(cleanup);

describe("Progress", () => {
	test("renders the label and value in a header row above the bar", () => {
		const screen = render(() => <Progress value={62} max={100} label="deploy" />);
		const bar = screen.getByRole("progressbar", { name: "deploy" });
		expect(bar.classList.contains("progress-track")).toBe(true);
		expect(bar.getAttribute("aria-valuenow")).toBe("62");
		expect(bar.getAttribute("aria-valuemax")).toBe("100");
		expect(bar.getAttribute("aria-labelledby")).not.toBeNull();
		const head = screen.container.querySelector(".progress-head");
		expect(head?.querySelector(".field-caption")?.textContent).toBe("deploy");
		expect(head?.querySelector(".progress-value")?.textContent).toBe("62 of 100");
		expect(screen.container.querySelector("label")).toBeNull();
	});

	test("derives a percent value when max is omitted", () => {
		const screen = render(() => <Progress value={0.62} label="upload" />);
		const bar = screen.getByRole("progressbar");
		expect(bar.getAttribute("aria-valuenow")).toBe("0.62");
		expect(bar.getAttribute("aria-valuemax")).toBe("1");
		expect(screen.container.querySelector(".progress-value")?.textContent).toBe("62%");
	});

	test("hideLabel removes the header row and names the bar directly", () => {
		const screen = render(() => <Progress value={0.5} label="quota" hideLabel />);
		const bar = screen.getByRole("progressbar", { name: "quota" });
		expect(bar.getAttribute("aria-label")).toBe("quota");
		expect(bar.getAttribute("aria-labelledby")).toBeNull();
		expect(screen.container.querySelector(".progress-head")).toBeNull();
	});

	test("indeterminate omits aria-valuenow and keys the stripe CSS", () => {
		const screen = render(() => <Progress indeterminate label="working" />);
		const bar = screen.getByRole("progressbar");
		expect(bar.parentElement?.classList.contains("progress-indeterminate")).toBe(true);
		expect(bar.getAttribute("aria-valuenow")).toBeNull();
		expect(bar.getAttribute("aria-valuetext")).toBeNull();
		expect(screen.container.querySelector(".progress-value")?.textContent).toBe("");
	});

	test("indeterminate shows valueText when given", () => {
		const screen = render(() => <Progress indeterminate label="working" valueText="Uploading…" />);
		const bar = screen.getByRole("progressbar", { name: "working" });
		expect(bar.getAttribute("aria-valuetext")).toBe("Uploading…");
		expect(screen.container.querySelector(".progress-value")?.textContent).toBe("Uploading…");
	});

	test("value and indeterminate are mutually exclusive", () => {
		// @ts-expect-error value and indeterminate are mutually exclusive
		const broken: ProgressProps = { value: 5, indeterminate: true, label: "impossible" };
		expect(broken.label).toBe("impossible");
	});

	test("sets the fill width from the fraction", () => {
		const screen = render(() => <Progress value={0.25} label="quarter" />);
		const fill = screen.getByRole("progressbar").firstElementChild as HTMLElement;
		expect(fill.style.getPropertyValue("--progress-value")).toBe("25%");
	});
});

describe("progressValue", () => {
	test("matches ProgressRing's clamp and value text", () => {
		expect(progressValue(1, 2)).toEqual({ max: 2, fraction: 0.5, now: 1, text: "1 of 2" });
		expect(progressValue(0.62).text).toBe("62%");
		expect(progressValue(5).fraction).toBe(1);
		expect(progressValue(-1, 10).now).toBe(0);
		expect(progressValue(NaN).fraction).toBe(0);
		expect(progressValue(1, 0).text).toBe("1 of 0");
	});
});

describe("Meter", () => {
	test("exposes meter values and the derived tone", () => {
		const screen = render(() => <Meter value={84} min={0} max={100} low={50} high={80} optimum={80} label="score" />);
		const bar = screen.getByRole("meter", { name: "score" });
		expect(bar.getAttribute("aria-valuenow")).toBe("84");
		expect(bar.getAttribute("aria-valuemin")).toBe("0");
		expect(bar.getAttribute("aria-valuemax")).toBe("100");
		expect(bar.parentElement?.classList.contains("progress-warning")).toBe(true);
	});

	const toneCases: Array<{
		name: string;
		props: { min: number; max: number; low?: number; high?: number; optimum?: number; value: number };
		tone: string;
	}> = [
		{ name: "no bounds is always the optimum region", props: { min: 0, max: 10, value: 5 }, tone: "success" },
		{
			name: "default optimum below low, value in the low region",
			props: { min: 0, max: 10, low: 8, high: 9, value: 5 },
			tone: "success",
		},
		{
			name: "default optimum below low, value in the suboptimal region",
			props: { min: 0, max: 10, low: 8, high: 9, value: 8.5 },
			tone: "warning",
		},
		{
			name: "default optimum below low, value in the even less good region",
			props: { min: 0, max: 10, low: 8, high: 9, value: 9.5 },
			tone: "error",
		},
		{
			name: "optimum above high, value in the even less good region",
			props: { min: 0, max: 10, low: 8, high: 9, optimum: 10, value: 5 },
			tone: "error",
		},
		{
			name: "optimum above high, value in the suboptimal region",
			props: { min: 0, max: 10, low: 8, high: 9, optimum: 10, value: 8.5 },
			tone: "warning",
		},
		{
			name: "optimum above high, value in the optimum region",
			props: { min: 0, max: 10, low: 8, high: 9, optimum: 10, value: 9.5 },
			tone: "success",
		},
		{
			name: "optimum inside low..high never yields error",
			props: { min: 0, max: 10, low: 1, high: 9, optimum: 2, value: 0.5 },
			tone: "warning",
		},
	];

	for (const toneCase of toneCases) {
		test(`tone derivation: ${toneCase.name}`, () => {
			const screen = render(() => (
				<Meter
					min={toneCase.props.min}
					max={toneCase.props.max}
					low={toneCase.props.low}
					high={toneCase.props.high}
					optimum={toneCase.props.optimum}
					value={toneCase.props.value}
					label="gauge"
				/>
			));
			expect(screen.getByRole("meter").parentElement?.classList.contains(`progress-${toneCase.tone}`)).toBe(true);
		});
	}

	test("meterTone is the pure mirror of the rendered tone", () => {
		expect(meterTone({ min: 0, max: 10, low: 8, high: 9, optimum: 10, value: 5 })).toBe("error");
		expect(meterTone({ min: 0, max: 10, value: 5 })).toBe("success");
	});

	test("header row renders the label and the clamped value text", () => {
		const screen = render(() => <Meter value={38} min={0} max={50} label="disk" />);
		const bar = screen.getByRole("meter", { name: "disk" });
		expect(bar.getAttribute("aria-valuenow")).toBe("38");
		expect(bar.getAttribute("aria-valuemin")).toBe("0");
		expect(bar.getAttribute("aria-valuemax")).toBe("50");
		expect(screen.container.querySelector(".field-caption")?.textContent).toBe("disk");
		expect(screen.container.querySelector(".progress-value")?.textContent).toBe("38 of 50");
	});
});
