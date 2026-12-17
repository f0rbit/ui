import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, flush, render, waitFor } from "../../test/solid";
import { Toaster, dismissToast, toast, toastPromise } from "./toast";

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

type Deferred<T> = {
	promise: Promise<T>;
	resolve: (value: T) => void;
	reject: (reason: unknown) => void;
};

function deferred<T>(): Deferred<T> {
	let resolveRef!: (value: T) => void;
	let rejectRef!: (reason: unknown) => void;
	const promise = new Promise<T>((resolve, reject) => {
		resolveRef = resolve;
		rejectRef = reject;
	});
	return { promise, resolve: resolveRef, reject: rejectRef };
}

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

describe("toastPromise", () => {
	test("loading shows and persists, then resolve swaps to success in place with the same id", async () => {
		const def = deferred<string>();
		const screen = render(() => <Toaster />);
		const toastId = track(
			toastPromise(def.promise, {
				loading: { title: "Saving…" },
				success: { title: "Saved", duration: 0 },
				error: { title: "Couldn't save", duration: 0 },
			}),
		);
		expect(typeof toastId).toBe("string");
		flush();
		const loadingItem = screen.getByRole("status");
		expect(loadingItem.textContent).toContain("Saving…");
		expect(loadingItem.querySelector(".spinner") !== null).toBe(true);
		await new Promise<void>((resolve) => {
			setTimeout(resolve, 20);
		});
		expect(screen.getByRole("status") === loadingItem).toBe(true);
		expect(loadingItem.textContent).toContain("Saving…");
		def.resolve("done");
		await waitFor(() => {
			expect(screen.queryByText("Saved") !== null).toBe(true);
		});
		const settledItem = screen.getByRole("status");
		expect(settledItem === loadingItem).toBe(true);
		expect(settledItem.textContent).toContain("Saved");
		expect(settledItem.querySelector(".spinner") === null).toBe(true);
		if (toastId !== undefined) dismissToast(toastId);
		flush();
		expect(screen.queryByText("Saved") === null).toBe(true);
	});

	test("a rejection swaps to the error message in place", async () => {
		const def = deferred<null>();
		const screen = render(() => <Toaster />);
		track(
			toastPromise(def.promise, {
				loading: "Saving…",
				success: { title: "Saved", duration: 0 },
				error: { title: "Couldn't save", duration: 0 },
			}),
		);
		flush();
		const loadingItem = screen.getByRole("status");
		def.reject(new Error("disk full"));
		await waitFor(() => {
			expect(screen.getByRole("alert").textContent.includes("Couldn't save")).toBe(true);
		});
		expect(screen.getByRole("alert") === loadingItem).toBe(true);
	});

	test("function messages receive the settled value or the rejection reason", async () => {
		const def = deferred<number>();
		const screen = render(() => <Toaster />);
		track(
			toastPromise(def.promise, {
				loading: "Saving…",
				success: (value) => ({ title: `Deleted ${String(value)} items`, duration: 0 }),
				error: (reason) => ({ title: `Couldn't delete: ${String(reason)}`, duration: 0 }),
			}),
		);
		flush();
		def.resolve(3);
		await waitFor(() => {
			expect(screen.queryByText("Deleted 3 items") !== null).toBe(true);
		});
	});

	test("after success settle the tone icon matches a plain success toast's icon", async () => {
		const def = deferred<string>();
		const screen = render(() => <Toaster />);
		track(
			toastPromise(def.promise, {
				loading: "Saving…",
				success: { title: "Saved", duration: 0 },
				error: { title: "Failed", duration: 0 },
			}),
		);
		flush();
		const loadingItem = screen.getByRole("status");
		expect(loadingItem.querySelector(".spinner") !== null).toBe(true);
		def.resolve("done");
		await waitFor(() => {
			expect(screen.getByRole("status").textContent.includes("Saved")).toBe(true);
		});
		const settledItem = screen.getByRole("status");
		expect(settledItem === loadingItem).toBe(true);
		const settledIcon = settledItem.querySelector(".toast-icon");
		expect(settledIcon !== null).toBe(true);
		expect((settledIcon?.querySelectorAll("path, circle").length ?? 0) > 0).toBe(true);
		track(toast({ tone: "success", title: "plain success", duration: 0 }));
		flush();
		const plainItem = [...screen.container.querySelectorAll(".toast")].at(-1);
		expect(plainItem !== undefined).toBe(true);
		const plainIcon = plainItem?.querySelector(".toast-icon");
		expect(settledIcon?.outerHTML === plainIcon?.outerHTML).toBe(true);
		expect(settledItem.querySelector(".spinner") === null).toBe(true);
	});

	test("after error settle the tone icon matches a plain error toast's icon", async () => {
		const def = deferred<null>();
		const screen = render(() => <Toaster />);
		track(
			toastPromise(def.promise, {
				loading: "Saving…",
				success: { title: "Saved", duration: 0 },
				error: { title: "Failed", duration: 0 },
			}),
		);
		flush();
		const loadingItem = screen.getByRole("status");
		def.reject(new Error("disk full"));
		await waitFor(() => {
			expect(screen.getByRole("alert").textContent.includes("Failed")).toBe(true);
		});
		const settledItem = screen.getByRole("alert");
		expect(settledItem === loadingItem).toBe(true);
		const settledIcon = settledItem.querySelector(".toast-icon");
		expect(settledIcon !== null).toBe(true);
		expect((settledIcon?.querySelectorAll("path, circle").length ?? 0) > 0).toBe(true);
		track(toast({ tone: "error", title: "plain failure", duration: 0 }));
		flush();
		const plainItem = [...screen.container.querySelectorAll(".toast")].at(-1);
		expect(plainItem !== undefined).toBe(true);
		const plainIcon = plainItem?.querySelector(".toast-icon");
		expect(settledIcon?.outerHTML === plainIcon?.outerHTML).toBe(true);
		expect(settledItem.querySelector(".spinner") === null).toBe(true);
	});

	test("a settled success toast auto-dismisses after its duration", async () => {
		const def = deferred<string>();
		const screen = render(() => <Toaster />);
		track(
			toastPromise(def.promise, {
				loading: "Saving…",
				success: { title: "Saved", duration: 20 },
				error: { title: "Failed", duration: 20 },
			}),
		);
		flush();
		expect(screen.getByRole("status").textContent).toContain("Saving…");
		def.resolve("done");
		await waitFor(() => {
			expect(screen.queryByRole("status") === null).toBe(true);
		});
	});

	test("dismissing a loading toast survives a later settle", async () => {
		const def = deferred<string>();
		const screen = render(() => <Toaster />);
		const toastId = track(
			toastPromise(def.promise, {
				loading: "Saving…",
				success: { title: "Saved", duration: 0 },
				error: { title: "Failed", duration: 0 },
			}),
		);
		flush();
		if (toastId !== undefined) dismissToast(toastId);
		flush();
		expect(screen.queryByText("Saving…") === null).toBe(true);
		def.resolve("done");
		await new Promise<void>((resolve) => {
			setTimeout(resolve, 20);
		});
		expect(screen.queryByText("Saved") === null).toBe(true);
		expect(screen.queryByRole("status") === null).toBe(true);
	});

	// Patches process/window listeners — kept last, with ordered inline cleanup.
	test("a rejection is handled on the toast side even with no Toaster mounted", async () => {
		const def = deferred<null>();
		const rejections: unknown[] = [];
		const onWindowUnhandled = (event: Event) => {
			rejections.push(event);
		};
		const onProcessUnhandled = (reason: unknown) => {
			rejections.push(reason);
		};
		window.addEventListener("unhandledrejection", onWindowUnhandled);
		process.on("unhandledRejection", onProcessUnhandled);
		track(
			toastPromise(def.promise, {
				loading: "Saving…",
				success: { title: "Saved", duration: 0 },
				error: { title: "Failed", duration: 0 },
			}),
		);
		def.reject(new Error("boom"));
		await new Promise<void>((resolve) => {
			setTimeout(resolve, 20);
		});
		process.off("unhandledRejection", onProcessUnhandled);
		window.removeEventListener("unhandledrejection", onWindowUnhandled);
		expect(rejections).toEqual([]);
	});
});
