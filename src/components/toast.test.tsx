import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, flush, render, waitFor } from "../../test/solid";
import { Toaster, dismissToast, toast } from "./toast";

afterEach(cleanup);

/** `toast()`'s ids live in a module-level store; dismiss them between tests so leftovers don't leak. */
const tracked: string[] = [];
afterEach(() => {
	for (const id of tracked) dismissToast(id);
	tracked.length = 0;
});

const track = (id: string | undefined) => {
	if (id !== undefined) tracked.push(id);
	return id;
};

describe("toast", () => {
	test("a toast queued from an event handler appears after flush", () => {
		const screen = render(() => (
			<>
				<Toaster />
				<button
					type="button"
					onClick={() => {
						track(toast({ title: "Deploy started", duration: 0 }));
					}}
				>
					queue
				</button>
			</>
		));
		fireEvent.click(screen.getByRole("button", { name: "queue" }));
		expect(screen.getByRole("status").textContent).toContain("Deploy started");
	});

	test("an imperative toast call shows after flush and dismissToast removes it", () => {
		const screen = render(() => <Toaster />);
		const id = track(toast({ title: "gone soon", duration: 0 }));
		flush();
		expect(screen.getByRole("status").textContent).toContain("gone soon");
		if (id !== undefined) dismissToast(id);
		flush();
		expect(screen.queryByText("gone soon")).toBeNull();
	});

	test("error toasts are role=alert, neutral toasts are role=status", () => {
		const screen = render(() => <Toaster />);
		track(toast({ title: "failed", tone: "error", duration: 0 }));
		track(toast({ title: "baking", duration: 0 }));
		flush();
		expect(screen.getByRole("alert").textContent).toContain("failed");
		expect(screen.getByRole("status").textContent).toContain("baking");
	});

	test("a toast action calls its handler and dismisses the toast", () => {
		let clicked = 0;
		const screen = render(() => <Toaster />);
		track(
			toast({
				title: "deploy failed",
				tone: "error",
				duration: 0,
				action: { label: "retry", onClick: () => clicked++ },
			}),
		);
		flush();
		fireEvent.click(screen.getByRole("button", { name: "retry" }));
		expect(clicked).toBe(1);
		flush();
		expect(screen.queryByText("deploy failed")).toBeNull();
	});

	test("a toast auto-dismisses after its duration", async () => {
		const screen = render(() => <Toaster />);
		track(toast({ title: "fleeting", duration: 20 }));
		flush();
		await waitFor(() => {
			expect(screen.queryByText("fleeting")).toBeNull();
		});
	});
});
