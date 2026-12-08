import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render, waitFor } from "@solidjs/testing-library";
import { CodeBlock } from "./code-block";

afterEach(cleanup);

function memoryClipboard() {
	const writes: string[] = [];
	return {
		writes,
		write: (text: string) => {
			writes.push(text);
			return Promise.resolve();
		},
	};
}

describe("CodeBlock", () => {
	test("shows the language label and the code", () => {
		const screen = render(() => <CodeBlock language="bash" code="devpad pipelines runs start" copy={false} />);
		expect(screen.getByText("bash")).toBeTruthy();
		expect(screen.getByText("devpad pipelines runs start")).toBeTruthy();
		expect(screen.queryByRole("button")).toBeNull();
	});

	test("copy calls the injected clipboard writer and flips its label", async () => {
		const clipboard = memoryClipboard();
		const screen = render(() => (
			<CodeBlock language="bash" code="bun run gate" clipboard={clipboard.write} copiedDuration={20} />
		));
		const button = screen.getByRole("button", { name: "copy" });
		fireEvent.click(button);
		await waitFor(() => {
			expect(screen.getByRole("button", { name: "copied" })).toBeTruthy();
		});
		expect(clipboard.writes).toEqual(["bun run gate"]);
		await waitFor(() => {
			expect(screen.getByRole("button", { name: "copy" })).toBeTruthy();
		});
	});

	test("a failing writer reports failure instead of copied", async () => {
		const screen = render(() => (
			<CodeBlock code="x" clipboard={() => Promise.reject(new Error("denied"))} copiedDuration={20} />
		));
		fireEvent.click(screen.getByRole("button", { name: "copy" }));
		await waitFor(() => {
			expect(screen.getByRole("button", { name: "copy failed" })).toBeTruthy();
		});
	});
});
