/**
 * Disclosure markers: the Lucide chevron, never the browser's triangle. Fixture needs are in FIXTURE.
 */
import type { Check, OpenPage } from "../check";

const FIXTURE = {
	/** A page with the outline and sidebar groups. */
	outline: "guides/long/",
	/** A page with a Markdown `<details>` and one inside `.not-content`. */
	details: "guides/no-outline/",
};

/** Summaries the kit draws a `::before` chevron on; sidebar groups have Starlight's caret instead. */
const OWN = ":is([data-docs-outline], .sl-markdown-content) summary";
const CARET = ".sidebar-content summary .caret";

const address = (base_url: string, path: string) => new URL(path, base_url.replace(/\/?$/, "/")).href;

const expect = (ok: boolean, message: string): readonly string[] => (ok ? [] : [message]);

const read = async (open: OpenPage, url: string, options: Parameters<OpenPage>[0]) => {
	const page = await open({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce", ...options });
	page.setDefaultTimeout(10_000);
	await page.goto(url, { waitUntil: "networkidle" });
	const found = await page.evaluate(
		(selectors) => {
			// Even the reduced-motion 0.01ms transition would have a turn read as its starting angle.
			document.head.insertAdjacentHTML(
				"beforeend",
				"<style>*::before { transition-property: none !important }</style>",
			);
			// A native marker belongs to a list-item box with a list style.
			const native = [...document.querySelectorAll("summary")]
				.filter((summary) => {
					const style = getComputedStyle(summary);
					return style.display === "list-item" && style.listStyleType !== "none";
				})
				.map((summary) => summary.textContent.trim());
			const canvas = getComputedStyle(document.body).backgroundColor;
			const drawn = (element: Element, pseudo?: string) => {
				const style = getComputedStyle(element, pseudo);
				return (
					style.maskImage.includes("data:image/svg+xml") &&
					Number.parseFloat(style.width) > 0 &&
					style.backgroundColor !== canvas
				);
			};
			const own = [...document.querySelectorAll(selectors.own)].map((summary) => {
				const closed = getComputedStyle(summary, "::before").transform;
				const drawnClosed = drawn(summary, "::before");
				summary.parentElement?.toggleAttribute("open", true);
				const turned = getComputedStyle(summary, "::before").transform !== closed;
				return { label: summary.textContent.trim(), drawn: drawnClosed, turned };
			});
			const carets = [...document.querySelectorAll(selectors.caret)].map((caret) => drawn(caret));
			return { native, own, carets };
		},
		{ own: OWN, caret: CARET },
	);
	await page.context().close();
	return found;
};

const inspect = async (open: OpenPage, base_url: string, path: string, options: Parameters<OpenPage>[0]) => {
	const found = await read(open, address(base_url, path), options);
	const label = `/${path}${options?.forcedColors ? " in forced colours" : ""}${options?.javaScriptEnabled === false ? " without JavaScript" : ""}`;
	return [
		...expect(found.native.length === 0, `${label}: native disclosure markers on ${found.native.join(", ")}`),
		...expect(found.own.length > 0, `${label}: no disclosure to check`),
		...found.own.flatMap((summary) => [
			...expect(summary.drawn, `${label}: "${summary.label}" shows no chevron`),
			...expect(summary.turned, `${label}: "${summary.label}" chevron does not turn when open`),
		]),
		...expect(found.carets.length > 0 && found.carets.every(Boolean), `${label}: a sidebar group shows no chevron`),
	];
};

const check: Check = async (open, base_url) => {
	const runs = [FIXTURE.outline, FIXTURE.details].flatMap((path) =>
		[{}, { forcedColors: "active" as const }, { javaScriptEnabled: false }].map((options) => ({ path, options })),
	);
	// One page at a time: WebKit stalls later checks' navigations after several at once.
	return runs.reduce<Promise<readonly string[]>>(
		async (done, { path, options }) => [...(await done), ...(await inspect(open, base_url, path, options))],
		Promise.resolve([]),
	);
};

export default check;
