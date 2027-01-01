/**
 * The header's "Jump or search" trigger and the handoff to Starlight's search. Starlight exposes no
 * search API, so this relies on the markup of Starlight 0.43 and Pagefind's default UI.
 */

const BUTTON = "site-search button[data-open-modal]";
const DIALOG = "site-search dialog";
const INPUT = "#starlight__search .pagefind-ui__search-input";

const searchDialog = () => document.querySelector<HTMLDialogElement>(DIALOG);

export const searchOpen = (): boolean => searchDialog()?.open === true;

const fill = (input: HTMLInputElement, query: string) => {
	input.value = query;
	input.dispatchEvent(new Event("input", { bubbles: true }));
	input.focus();
};

// Pagefind builds its input once the page is idle, which can be after the dialog opens.
const withInput = (dialog: HTMLDialogElement, use: (input: HTMLInputElement) => void) => {
	const find = () => dialog.querySelector<HTMLInputElement>(INPUT);
	const present = find();
	if (present) {
		use(present);
		return;
	}
	const observer = new MutationObserver(() => {
		const late = find();
		if (!late) return;
		observer.disconnect();
		use(late);
	});
	observer.observe(dialog, { childList: true, subtree: true });
	dialog.addEventListener(
		"close",
		() => {
			observer.disconnect();
		},
		{ once: true },
	);
};

/** Opens search with `query`; without the text when Pagefind's input never shows up. */
export const openSearch = (query: string): void => {
	document.querySelector<HTMLButtonElement>(BUTTON)?.click();
	const dialog = searchDialog();
	if (!dialog) return;
	if (!dialog.open) dialog.showModal();
	withInput(dialog, (input) => {
		fill(input, query);
	});
};

type PageJump = { openPageJump: (trigger: HTMLElement) => void };

const isShortcut = (event: KeyboardEvent) =>
	(event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "k";

/** Wires the trigger and ⌘K / Ctrl+K. `load` imports the palette, on first use. */
export const bindJump = (load: () => Promise<PageJump>): void => {
	const trigger = document.querySelector<HTMLButtonElement>("button[data-docs-jump]");
	if (!trigger) return;
	const open = () => {
		void load().then(
			(jump) => {
				jump.openPageJump(trigger);
			},
			() => {
				openSearch("");
			},
		);
	};
	const modifier = trigger.querySelector("[data-docs-modifier]");
	if (modifier && /Mac|iPhone|iPod|iPad/i.test(navigator.userAgent)) modifier.textContent = "⌘";
	trigger.addEventListener("click", open);
	trigger.disabled = false;
	// Capture, so that Starlight's own listener never sees the key.
	window.addEventListener(
		"keydown",
		(event) => {
			if (!isShortcut(event)) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			if (!searchOpen()) open();
		},
		true,
	);
};
