/**
 * The page jump palette. Imported on first open, so that no page pays for it up front.
 */
import { CommandPalette, type CommandPaletteCommand, type CommandPaletteQueryAction } from "@f0rbit/ui";
import { render } from "@solidjs/web";
import { z } from "astro/zod";
import { createMemo, createSignal, flush } from "solid-js";
import { href } from "../landing/href";
import type { PageEntry } from "./page-groups";
import { openSearch, searchOpen } from "./search-handoff";

type Pages = { status: "loading" } | { status: "failed" } | { status: "ready"; entries: readonly PageEntry[] };

const schema = z.array(
	z.object({
		title: z.string(),
		path: z.string(),
		group: z.string().optional(),
		description: z.string().optional(),
	}),
);

const failed: Pages = { status: "failed" };

const readPages = async (response: Response): Promise<Pages> => {
	if (!response.ok) return failed;
	const parsed = schema.safeParse(await response.json());
	return parsed.success ? { status: "ready", entries: parsed.data } : failed;
};

const fetchPages = (): Promise<Pages> =>
	fetch(href("/docs-kit/pages.json"))
		.then(readPages)
		.catch(() => failed);

const pageLink = (path: string) => {
	const link = href(path);
	// Starlight marks its search element when the site's `trailingSlash` is "never".
	const strip = document.querySelector("site-search[data-strip-trailing-slash]") !== null;
	return strip ? link.replace(/(.)\/$/, "$1") : link;
};

const toCommand = (page: PageEntry): CommandPaletteCommand => ({
	id: pageLink(page.path),
	label: page.title,
	group: page.group,
	description: page.description,
});

const searchRow: CommandPaletteQueryAction = {
	command: (query) => ({
		id: "docs-kit:full-text",
		label: query === "" ? "Search full text" : `Search full text for “${query}”`,
		description: import.meta.env.DEV
			? "Not available in astro dev. Build and preview the site to search."
			: "Search inside pages with Pagefind.",
	}),
	// The palette has closed and returned focus by now, so search can take it straight away.
	onRun: openSearch,
};

const emptyText = { loading: "Loading pages…", failed: "The page list didn't load.", ready: "No matches" };

const createPageJump = () => {
	const [open, setOpen] = createSignal(false);
	const [pages, setPages] = createSignal<Pages>({ status: "loading" });
	let request: Promise<void> | undefined;

	const Palette = () => {
		const commands = createMemo(() => {
			const current = pages();
			return current.status === "ready" ? current.entries.map(toCommand) : [];
		});
		return (
			<CommandPalette
				open={open()}
				onClose={() => {
					setOpen(false);
				}}
				commands={commands()}
				onRun={(command) => {
					window.location.assign(command.id);
				}}
				queryAction={searchRow}
				label="Jump or search"
				placeholder="Jump or search…"
				emptyState={emptyText[pages().status]}
			/>
		);
	};

	render(() => <Palette />, document.body.appendChild(document.createElement("div")));

	const load = () => {
		request ??= fetchPages().then((next) => {
			setPages(next);
			// Forgotten, so that the next open tries again.
			if (next.status === "failed") request = undefined;
		});
	};

	return (trigger: HTMLElement) => {
		if (searchOpen() || open()) return;
		load();
		// The palette returns focus to whatever had it when it opened.
		trigger.focus();
		setOpen(true);
		flush();
	};
};

let show: ((trigger: HTMLElement) => void) | undefined;

export const openPageJump = (trigger: HTMLElement): void => {
	show ??= createPageJump();
	show(trigger);
};
