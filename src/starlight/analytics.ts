const ENDPOINT = "https://pulse.devpad.tools";

/** Does nothing unless Head.astro wrote the site's `analytics` config into the page. */
export const initAnalytics = async (): Promise<void> => {
	const meta = document.querySelector<HTMLMetaElement>('meta[name="f0rbit-docs:analytics"]');
	const project = meta?.dataset.project;
	const key = meta?.dataset.key;
	if (!project || !key) return;
	// An optional peer: only a site that sets `analytics` needs it installed.
	const { createPulse } = await import("@f0rbit/pulse-client");
	const pulse = createPulse({ project_id: project, ingest_key: key, endpoint: ENDPOINT, auto_pageview: true });
	window.addEventListener("error", (event) => {
		const cause: unknown = event.error;
		pulse.captureError(cause ?? new Error(event.message), {
			source: "window.onerror",
			filename: event.filename,
			lineno: event.lineno,
			colno: event.colno,
		});
	});
	window.addEventListener("unhandledrejection", (event) => {
		const cause: unknown = event.reason;
		pulse.captureError(cause ?? new Error("unhandledrejection"), { source: "unhandledrejection" });
	});
};
