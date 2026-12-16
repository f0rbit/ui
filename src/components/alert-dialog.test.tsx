import { afterEach, describe, expect, test } from "bun:test";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { cleanup, fireEvent, flush, render, waitFor, within } from "../../test/solid";
import { AlertDialog, AlertDialogHost, confirmDialog, type AlertDialogTone } from "./alert-dialog";

afterEach(cleanup);

function Harness(props: { tone?: AlertDialogTone; onConfirm?: () => void | Promise<void>; onCancel?: () => void }) {
	const [open, setOpen] = createSignal(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				open
			</button>
			<AlertDialog
				open={open()}
				title="Delete item?"
				description="This action cannot be undone."
				tone={props.tone}
				onConfirm={async () => {
					await props.onConfirm?.();
					setOpen(false);
				}}
				onCancel={() => {
					props.onCancel?.();
					setOpen(false);
				}}
			/>
		</>
	);
}

const renderAlert = (markup: () => JSX.Element) => {
	const rendered = render(markup);
	// The dialog is portalled to document.body, outside the render container.
	const screen = within(rendered.baseElement);
	return { screen, base: rendered.baseElement };
};

const openAlert = (markup: () => JSX.Element) => {
	const result = renderAlert(markup);
	fireEvent.click(result.screen.getByRole("button", { name: "open" }));
	return result;
};

describe("AlertDialog", () => {
	test("renders an alertdialog labelled by its title and described by its description", () => {
		const { screen } = openAlert(() => <Harness />);
		const dialog = screen.getByRole("alertdialog");
		const title = screen.getByText("Delete item?");
		expect(dialog.getAttribute("aria-labelledby")).toBe(title.id);
		const description = screen.getByText("This action cannot be undone.");
		expect(dialog.getAttribute("aria-describedby")).toBe(description.id);
	});

	test("focuses the Cancel button on open", () => {
		const { screen } = openAlert(() => <Harness />);
		expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
	});

	test("Escape cancels, never confirms", () => {
		let cancelled = false;
		let confirmed = false;
		const { screen } = openAlert(() => (
			<Harness
				onCancel={() => {
					cancelled = true;
				}}
				onConfirm={() => {
					confirmed = true;
				}}
			/>
		));
		fireEvent.keyDown(document, { key: "Escape" });
		expect(cancelled).toBe(true);
		expect(confirmed).toBe(false);
		expect(screen.queryByRole("alertdialog")).toBeNull();
	});

	test("a scrim click does not close the dialog", () => {
		const { screen, base } = openAlert(() => <Harness />);
		const overlay = base.querySelector<HTMLElement>(".overlay");
		fireEvent.click(overlay as HTMLElement);
		expect(screen.queryByRole("alertdialog")).not.toBeNull();
	});

	test("the confirm button awaits its promise and shows a loading state", async () => {
		let resolveConfirm: (() => void) | undefined;
		const { screen } = openAlert(() => (
			<Harness
				onConfirm={() =>
					new Promise<void>((resolve) => {
						resolveConfirm = resolve;
					})
				}
			/>
		));
		const confirmButton = screen.getByRole("button", { name: "Confirm" });
		fireEvent.click(confirmButton);
		await waitFor(() => {
			expect(confirmButton.getAttribute("aria-busy")).toBe("true");
		});
		expect(screen.queryByRole("alertdialog")).not.toBeNull();
		resolveConfirm?.();
		await waitFor(() => {
			expect(screen.queryByRole("alertdialog")).toBeNull();
		});
	});

	test("destructive tone styles the confirm button as secondary/error", () => {
		const { screen } = openAlert(() => <Harness tone="destructive" />);
		const confirmButton = screen.getByRole("button", { name: "Confirm" });
		expect(confirmButton.classList.contains("btn-secondary")).toBe(true);
		expect(confirmButton.classList.contains("btn-tone-error")).toBe(true);
	});

	test("the default tone uses a primary confirm button", () => {
		const { screen } = openAlert(() => <Harness />);
		expect(screen.getByRole("button", { name: "Confirm" }).classList.contains("btn-primary")).toBe(true);
	});

	test("custom labels override Confirm and Cancel", () => {
		let cancelled = false;
		const { screen } = renderAlert(() => (
			<AlertDialog
				open
				title="Delete item?"
				confirmLabel="Delete"
				cancelLabel="Keep it"
				onCancel={() => {
					cancelled = true;
				}}
			/>
		));
		fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
		expect(cancelled).toBe(true);
		expect(screen.queryByRole("button", { name: "Delete" })).not.toBeNull();
	});

	test("without a description there is no describedby and no paragraph", () => {
		const { screen } = renderAlert(() => <AlertDialog open title="Reset?" />);
		const dialog = screen.getByRole("alertdialog");
		expect(dialog.hasAttribute("aria-describedby")).toBe(false);
		expect(screen.queryByText("This action cannot be undone.")).toBeNull();
	});
});

const renderHost = () => {
	const rendered = render(() => <AlertDialogHost />);
	return { screen: within(rendered.baseElement) };
};

describe("confirmDialog", () => {
	test("resolves true after the confirm button is clicked", async () => {
		const { screen } = renderHost();
		const promise = confirmDialog({ title: "Deploy?", description: "Ship to production." });
		fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));
		expect(await promise).toBe(true);
	});

	test("resolves false on Cancel and on Escape", async () => {
		const { screen } = renderHost();
		const first = confirmDialog({ title: "Deploy?" });
		fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
		expect(await first).toBe(false);

		const second = confirmDialog({ title: "Deploy?" });
		// The dialog only exists once the write commits; flush before acting on it.
		flush();
		fireEvent.keyDown(document, { key: "Escape" });
		expect(await second).toBe(false);
	});

	test("a second call queues until the first resolves", async () => {
		const { screen } = renderHost();
		let resolveFirst: (() => void) | undefined;
		const first = confirmDialog({
			title: "first",
			onConfirm: () =>
				new Promise<void>((resolve) => {
					resolveFirst = resolve;
				}),
		});
		const second = confirmDialog({ title: "second" });
		await screen.findByText("first");
		expect(screen.queryByText("second")).toBeNull();

		fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
		expect(screen.queryByText("second")).toBeNull();
		resolveFirst?.();
		expect(await first).toBe(true);
		await screen.findByText("second");

		fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
		expect(await second).toBe(false);
	});

	test("the dialog is gone between calls", async () => {
		const { screen } = renderHost();
		const promise = confirmDialog({ title: "done" });
		fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));
		expect(await promise).toBe(true);
		// The resolve and the close land in the same microtask chain; flush before asserting the DOM.
		flush();
		expect(screen.queryByRole("alertdialog")).toBeNull();
	});

	test("a call from an event handler shows the dialog and resolves after flush", async () => {
		const { screen } = renderHost();
		render(() => (
			<button
				type="button"
				onClick={() => {
					void confirmDialog({ title: "From handler" });
				}}
			>
				ask
			</button>
		));
		fireEvent.click(screen.getByRole("button", { name: "ask" }));
		const confirmButton = await screen.findByRole("button", { name: "Confirm" });
		fireEvent.click(confirmButton);
		await waitFor(() => {
			expect(screen.queryByRole("alertdialog")).toBeNull();
		});
	});
});
