import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render } from "../../test/solid";
import { Accordion, AccordionItem } from "./accordion";

afterEach(cleanup);

const triggersOf = (screen: ReturnType<typeof render>) => screen.getAllByRole("button");

const triggerOf = (screen: ReturnType<typeof render>, name: string) => screen.getByRole("button", { name });

describe("Accordion", () => {
	test("single: opening one item closes the others", () => {
		const screen = render(() => (
			<Accordion type="single" defaultValue="a">
				<AccordionItem value="a" trigger="item a">
					content a
				</AccordionItem>
				<AccordionItem value="b" trigger="item b">
					content b
				</AccordionItem>
			</Accordion>
		));
		expect(screen.getByText("content a")).toBeTruthy();
		fireEvent.click(triggerOf(screen, "item b"));
		expect(screen.queryByText("content a")).toBeNull();
		expect(screen.getByText("content b")).toBeTruthy();
	});

	test("single: collapsible=false keeps one item open", () => {
		const screen = render(() => (
			<Accordion type="single" defaultValue="a" collapsible={false}>
				<AccordionItem value="a" trigger="item a">
					content a
				</AccordionItem>
				<AccordionItem value="b" trigger="item b">
					content b
				</AccordionItem>
			</Accordion>
		));
		fireEvent.click(triggerOf(screen, "item a"));
		expect(screen.getByText("content a")).toBeTruthy();
	});

	test("single: collapsible closes the last open item", () => {
		const screen = render(() => (
			<Accordion type="single" defaultValue="a">
				<AccordionItem value="a" trigger="item a">
					content a
				</AccordionItem>
			</Accordion>
		));
		fireEvent.click(triggerOf(screen, "item a"));
		expect(screen.queryByText("content a")).toBeNull();
	});

	test("multiple: items toggle independently", () => {
		const screen = render(() => (
			<Accordion type="multiple" defaultValue={["a"]}>
				<AccordionItem value="a" trigger="item a">
					content a
				</AccordionItem>
				<AccordionItem value="b" trigger="item b">
					content b
				</AccordionItem>
			</Accordion>
		));
		fireEvent.click(triggerOf(screen, "item b"));
		expect(screen.getByText("content a")).toBeTruthy();
		expect(screen.getByText("content b")).toBeTruthy();
		fireEvent.click(triggerOf(screen, "item b"));
		expect(screen.queryByText("content b")).toBeNull();
		expect(screen.getByText("content a")).toBeTruthy();
	});

	test("controlled: reports the next value and follows the prop", () => {
		const changes: Array<string | null> = [];
		const screen = render(() => (
			<Accordion type="single" value={null} onValueChange={(value) => changes.push(value)}>
				<AccordionItem value="a" trigger="item a">
					content a
				</AccordionItem>
				<AccordionItem value="b" trigger="item b">
					content b
				</AccordionItem>
			</Accordion>
		));
		expect(screen.queryByText("content a")).toBeNull();
		fireEvent.click(triggerOf(screen, "item a"));
		expect(changes).toEqual(["a"]);
		expect(screen.queryByText("content a")).toBeNull();
	});

	test("multiple controlled: reports the next array", () => {
		const changes: string[][] = [];
		const screen = render(() => (
			<Accordion type="multiple" value={[]} onValueChange={(value) => changes.push(value)}>
				<AccordionItem value="a" trigger="item a">
					content a
				</AccordionItem>
			</Accordion>
		));
		fireEvent.click(triggerOf(screen, "item a"));
		expect(changes).toEqual([["a"]]);
	});

	test("arrow navigation skips disabled items", () => {
		const screen = render(() => (
			<Accordion type="single">
				<AccordionItem value="a" trigger="item a">
					content a
				</AccordionItem>
				<AccordionItem value="b" trigger="item b" disabled>
					content b
				</AccordionItem>
				<AccordionItem value="c" trigger="item c">
					content c
				</AccordionItem>
			</Accordion>
		));
		const [first, , third] = triggersOf(screen);
		first.focus();
		fireEvent.keyDown(first, { key: "ArrowDown" });
		expect(document.activeElement).toBe(third);
		fireEvent.keyDown(third, { key: "ArrowUp" });
		expect(document.activeElement).toBe(first);
	});

	test("Home and End move to the first and last enabled triggers", () => {
		const screen = render(() => (
			<Accordion type="single">
				<AccordionItem value="a" trigger="item a">
					content a
				</AccordionItem>
				<AccordionItem value="b" trigger="item b" disabled>
					content b
				</AccordionItem>
				<AccordionItem value="c" trigger="item c">
					content c
				</AccordionItem>
			</Accordion>
		));
		const [first, , last] = triggersOf(screen);
		fireEvent.keyDown(last, { key: "Home" });
		expect(document.activeElement).toBe(first);
		fireEvent.keyDown(first, { key: "End" });
		expect(document.activeElement).toBe(last);
	});

	test("items render their trigger inside a heading", () => {
		const screen = render(() => (
			<Accordion type="single">
				<AccordionItem value="a" trigger="item a">
					content a
				</AccordionItem>
			</Accordion>
		));
		const heading = screen.getByRole("heading");
		expect(heading.tagName).toBe("H3");
		expect(heading.querySelector("button")?.textContent).toContain("item a");
	});

	test("headingLevel sets every item's heading level", () => {
		const screen = render(() => (
			<Accordion type="single" headingLevel={5}>
				<AccordionItem value="a" trigger="item a">
					content a
				</AccordionItem>
			</Accordion>
		));
		expect(screen.getByRole("heading").tagName).toBe("H5");
	});

	test("trigger has aria-controls on the item's region", () => {
		const screen = render(() => (
			<Accordion type="single" defaultValue="a">
				<AccordionItem value="a" trigger="item a">
					content a
				</AccordionItem>
			</Accordion>
		));
		const trigger = triggerOf(screen, "item a");
		const region = screen.getByRole("region", { name: "item a" });
		expect(trigger.getAttribute("aria-controls")).toBe(region.id);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
	});

	test("an AccordionItem without an Accordion parent degrades to an uncontrolled Collapsible", () => {
		// The context is `| null` (not default-less) so this must not throw ContextNotFoundError.
		const screen = render(() => (
			<AccordionItem value="a" trigger="item a">
				content a
			</AccordionItem>
		));
		const trigger = triggerOf(screen, "item a");
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		fireEvent.click(trigger);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		expect(screen.getByText("content a")).toBeTruthy();
	});
});
