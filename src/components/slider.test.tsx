import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "../../test/solid";
import { Slider, clampRange } from "./slider";

afterEach(cleanup);

const noop = () => undefined;

const inputOf = (container: HTMLElement) => {
	const el = container.querySelector("input");
	expect(el).toBeInstanceOf(HTMLInputElement);
	return el as HTMLInputElement;
};

const inputAt = (container: HTMLElement, index: number) => {
	const el = [...container.querySelectorAll("input")].at(index);
	expect(el).toBeInstanceOf(HTMLInputElement);
	return el as HTMLInputElement;
};

const drag = (el: HTMLInputElement, value: string) => {
	el.value = value;
	fireEvent.input(el);
};

describe("clampRange", () => {
	test("keeps an in-bounds pair", () => {
		expect(clampRange([20, 80], 0, 100)).toEqual([20, 80]);
	});

	test("clamps values outside min and max", () => {
		expect(clampRange([-10, 150], 0, 100)).toEqual([0, 100]);
	});

	test("collapses a crossed pair onto the lower value", () => {
		expect(clampRange([90, 80], 0, 100)).toEqual([80, 80]);
	});

	test("enforces the minimum gap by pushing the end out", () => {
		expect(clampRange([20, 25], 0, 100, 10)).toEqual([20, 30]);
	});

	test("stops a crossed start at the end minus the gap", () => {
		expect(clampRange([90, 80], 0, 100, 10)).toEqual([70, 80]);
	});

	test("a gap wider than the span collapses to the full range", () => {
		expect(clampRange([40, 60], 0, 100, 100)).toEqual([0, 100]);
		expect(clampRange([40, 60], 0, 100, 500)).toEqual([0, 100]);
	});

	test("a zero-width range pins both thumbs", () => {
		expect(clampRange([40, 60], 50, 50)).toEqual([50, 50]);
	});
});

describe("Slider (single)", () => {
	test("renders a native range input with the bound value", () => {
		const screen = render(() => <Slider label="deploy size" value={40} onChange={noop} />);
		const el = inputOf(screen.container);
		expect(el.type).toBe("range");
		expect(el.value).toBe("40");
	});

	test("clamps the value into min/max", () => {
		const screen = render(() => <Slider label="deploy size" value={150} min={0} max={100} onChange={noop} />);
		expect(inputOf(screen.container).value).toBe("100");
	});

	test("input events call onChange with the numeric value", () => {
		const received: number[] = [];
		const screen = render(() => <Slider label="deploy size" value={20} onChange={(value) => received.push(value)} />);
		drag(inputOf(screen.container), "45");
		expect(received).toEqual([45]);
	});

	test("aria-valuetext uses formatValue", () => {
		const screen = render(() => (
			<Slider
				label="brightness"
				min={0}
				max={1}
				step={0.05}
				value={0.5}
				formatValue={(value) => `${String(Math.round(value * 100))}%`}
				onChange={noop}
			/>
		));
		expect(inputOf(screen.container).getAttribute("aria-valuetext")).toBe("50%");
	});

	test("without formatValue there is no aria-valuetext", () => {
		const screen = render(() => <Slider label="deploy size" value={40} onChange={noop} />);
		expect(inputOf(screen.container).getAttribute("aria-valuetext")).toBeNull();
	});

	test("disabled renders a disabled input and the disabled class", () => {
		const screen = render(() => <Slider label="deploy size" value={40} disabled onChange={noop} />);
		const el = inputOf(screen.container);
		expect(el.disabled).toBe(true);
		expect(screen.container.querySelector(".slider-disabled")).not.toBeNull();
	});

	test("the label names the thumb", () => {
		const screen = render(() => <Slider label="deploy size" value={40} onChange={noop} />);
		expect(inputOf(screen.container).getAttribute("aria-label")).toBe("deploy size");
	});
});

describe("Slider caption", () => {
	test("the caption renders above the input and names it, with no <label> wrapping it", () => {
		const screen = render(() => <Slider label="deploy size" value={40} onChange={noop} />);
		const caption = screen.container.querySelector(".field-caption");
		expect(caption?.textContent).toBe("deploy size");
		expect(screen.getByRole("slider", { name: "deploy size" })).toBeTruthy();
		expect(screen.container.querySelector("label")).toBeNull();
	});

	test("hideLabel removes the caption (and the head) but keeps the accessible name", () => {
		const screen = render(() => <Slider label="deploy size" value={40} hideLabel onChange={noop} />);
		expect(screen.container.querySelector(".field-caption")).toBeNull();
		expect(screen.container.querySelector(".slider-head")).toBeNull();
		expect(screen.getByRole("slider", { name: "deploy size" })).toBeTruthy();
	});

	test("hideLabel hides the range head too; both thumbs keep their names", () => {
		const screen = render(() => <Slider label="price" range value={[20, 80]} hideLabel onChange={noop} />);
		expect(screen.container.querySelector(".field-caption")).toBeNull();
		expect(screen.getByRole("slider", { name: "price minimum" })).toBeTruthy();
		expect(screen.getByRole("slider", { name: "price maximum" })).toBeTruthy();
	});

	test("with formatValue the caption sits in the head row next to the value", () => {
		const screen = render(() => (
			<Slider
				label="brightness"
				min={0}
				max={1}
				value={0.5}
				formatValue={(value) => `${String(Math.round(value * 100))}%`}
				onChange={noop}
			/>
		));
		const head = screen.container.querySelector(".slider-head");
		expect(head?.querySelector(".field-caption")?.textContent).toBe("brightness");
	});
});

describe("Slider formatted value display", () => {
	test("formatValue renders the formatted value in the head row", () => {
		const screen = render(() => (
			<Slider
				label="brightness"
				min={0}
				max={1}
				step={0.05}
				value={0.5}
				formatValue={(value) => `${String(Math.round(value * 100))}%`}
				onChange={noop}
			/>
		));
		const head = screen.container.querySelector(".slider-head");
		expect(head === null).toBe(false);
		expect(head?.querySelector(".field-caption")?.textContent).toBe("brightness");
		expect(head?.querySelector(".slider-value")?.textContent).toBe("50%");
	});

	test("without formatValue the markup keeps a bare caption row", () => {
		const screen = render(() => <Slider label="deploy size" value={40} onChange={noop} />);
		expect(screen.container.querySelector(".slider-head") === null).toBe(true);
		expect(screen.container.querySelector(".slider-value") === null).toBe(true);
		expect(screen.container.querySelector(".field-caption")?.textContent).toBe("deploy size");
	});

	test("range formatValue joins both formatted thumbs", () => {
		const screen = render(() => (
			<Slider label="price" range value={[20, 80]} formatValue={(value) => `$${String(value)}`} onChange={noop} />
		));
		expect(screen.container.querySelector(".slider-value")?.textContent).toBe("$20–$80");
	});

	test("a range without formatValue renders no head row", () => {
		const screen = render(() => <Slider label="price" range value={[20, 80]} onChange={noop} />);
		expect(screen.container.querySelector(".slider-head") === null).toBe(true);
	});
});

describe("Slider (range)", () => {
	test("renders two thumbs labelled minimum and maximum", () => {
		const screen = render(() => <Slider label="price" range value={[20, 80]} onChange={noop} />);
		expect(inputAt(screen.container, 0).getAttribute("aria-label")).toBe("price minimum");
		expect(inputAt(screen.container, 1).getAttribute("aria-label")).toBe("price maximum");
		expect(inputAt(screen.container, 0).value).toBe("20");
		expect(inputAt(screen.container, 1).value).toBe("80");
	});

	test("input events call onChange with the tuple", () => {
		const received: Array<[number, number]> = [];
		const screen = render(() => (
			<Slider label="price" range value={[20, 80]} onChange={(value) => received.push(value)} />
		));
		drag(inputAt(screen.container, 1), "90");
		expect(received).toEqual([[20, 90]]);
	});

	test("the thumbs never cross: the start thumb stops at the end", () => {
		const received: Array<[number, number]> = [];
		const screen = render(() => (
			<Slider label="price" range value={[20, 80]} onChange={(value) => received.push(value)} />
		));
		drag(inputAt(screen.container, 0), "90");
		expect(received).toEqual([[80, 80]]);
	});

	test("the thumbs never cross: the end thumb stops at the start", () => {
		const received: Array<[number, number]> = [];
		const screen = render(() => (
			<Slider label="price" range value={[20, 80]} onChange={(value) => received.push(value)} />
		));
		drag(inputAt(screen.container, 1), "10");
		expect(received).toEqual([[20, 20]]);
	});

	test("minGap keeps the thumbs apart in both directions", () => {
		const received: Array<[number, number]> = [];
		const screen = render(() => (
			<Slider label="price" range minGap={10} value={[20, 80]} onChange={(value) => received.push(value)} />
		));
		drag(inputAt(screen.container, 0), "90");
		expect(received).toEqual([[70, 80]]);
		drag(inputAt(screen.container, 1), "25");
		expect(received).toEqual([
			[70, 80],
			[20, 30],
		]);
	});

	test("normalizes a value pair closer than minGap", () => {
		const screen = render(() => <Slider label="price" range minGap={10} value={[20, 25]} onChange={noop} />);
		expect(inputAt(screen.container, 0).value).toBe("20");
		expect(inputAt(screen.container, 1).value).toBe("30");
	});

	test("aria-valuetext applies to both thumbs", () => {
		const screen = render(() => (
			<Slider label="price" range value={[20, 80]} formatValue={(value) => `$${String(value)}`} onChange={noop} />
		));
		expect(inputAt(screen.container, 0).getAttribute("aria-valuetext")).toBe("$20");
		expect(inputAt(screen.container, 1).getAttribute("aria-valuetext")).toBe("$80");
	});

	test("disabled disables both thumbs", () => {
		const screen = render(() => <Slider label="price" range value={[20, 80]} disabled onChange={noop} />);
		expect(inputAt(screen.container, 0).disabled).toBe(true);
		expect(inputAt(screen.container, 1).disabled).toBe(true);
	});
});

describe("Slider types", () => {
	test("a tuple value without range does not compile", () => {
		render(() => (
			// @ts-expect-error: a tuple value needs the range discriminant
			<Slider label="price" value={[10, 20]} onChange={noop} />
		));
	});
});
