import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "../../test/solid";
import { Step, Stepper } from "./stepper";

afterEach(cleanup);

describe("Stepper", () => {
	test("a Step rendered through a props spread numbers without a diagnostic", () => {
		const props = { title: "spread" };
		const screen = render(() => (
			<Stepper>
				<Step title="one" />
				<Step {...props} />
			</Stepper>
		));
		const indicators = Array.from(screen.container.querySelectorAll(".step-indicator"));
		expect(indicators.at(1)?.textContent).toBe("2");
	});

	test("steps auto-number in render order", () => {
		const screen = render(() => (
			<Stepper>
				<Step title="one" />
				<Step title="two" />
			</Stepper>
		));
		const indicators = Array.from(screen.container.querySelectorAll(".step-indicator"));
		expect(indicators.at(0)?.textContent).toBe("1");
		expect(indicators.at(1)?.textContent).toBe("2");
	});

	test("an explicit number wins and the status classes follow status", () => {
		const screen = render(() => (
			<Stepper>
				<Step title="done" number={5} status="completed" />
				<Step title="now" status="current" />
			</Stepper>
		));
		const steps = Array.from(screen.container.querySelectorAll(".step"));
		expect(steps.at(0)?.classList.contains("step-completed")).toBe(true);
		expect(steps.at(0)?.querySelector(".step-indicator svg")).toBeTruthy();
		expect(steps.at(1)?.classList.contains("step-current")).toBe(true);
	});

	test("orientation follows the Stepper; an explicit one wins", () => {
		const screen = render(() => (
			<Stepper orientation="vertical">
				<Step title="one" />
				<Step title="two" orientation="horizontal" />
			</Stepper>
		));
		expect(screen.container.querySelector(".stepper-vertical")).toBeTruthy();
		const steps = Array.from(screen.container.querySelectorAll(".step"));
		expect(steps.at(0)?.classList.contains("vertical-connector-item")).toBe(true);
		expect(steps.at(1)?.classList.contains("vertical-connector-item")).toBe(false);
	});

	test("a Step without a Stepper parent degrades to step 1, vertical", () => {
		// The contexts are `| null` (not default-less) so this must not throw ContextNotFoundError.
		const screen = render(() => <Step title="solo" />);
		expect(screen.container.querySelector(".step-indicator")?.textContent).toBe("1");
		expect(screen.container.querySelector(".step.vertical-connector-item")).toBeTruthy();
	});
});
