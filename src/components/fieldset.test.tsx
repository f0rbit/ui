import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render } from "@solidjs/testing-library";
import { Fieldset } from "./fieldset";

afterEach(cleanup);

describe("Fieldset", () => {
	test("count renders as a small Badge beside the legend, then the note", () => {
		const screen = render(() => (
			<Fieldset legend="deploy targets" count={2} description="optional">
				body
			</Fieldset>
		));
		const legend = screen.container.querySelector("legend");
		const count = legend?.querySelector(".badge.badge-sm");
		expect(count?.textContent).toBe("2");
		expect(count?.nextElementSibling?.classList.contains("fieldset-note")).toBe(true);
	});

	test("no count renders no badge; a count of 0 still renders", () => {
		const none = render(() => <Fieldset legend="a">body</Fieldset>);
		expect(none.container.querySelector(".badge")).toBeNull();
		cleanup();
		const zero = render(() => (
			<Fieldset legend="b" count={0}>
				body
			</Fieldset>
		));
		expect(zero.container.querySelector(".badge")?.textContent).toBe("0");
	});
});
