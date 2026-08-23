/**
 * Pulse analytics for the docs site (static GitHub Pages build — no runtime
 * env, so the pk_* ingest key is hardcoded here; pk_* keys are write-only).
 *
 * Importing this module in a browser context eagerly initializes and installs
 * error handlers. No-ops cleanly outside the browser (SSR/prerender).
 */

import { createPulse, type Pulse } from "@f0rbit/pulse-client";

const ENDPOINT = "https://pulse.devpad.tools";
const PROJECT_ID = "project_09c20ae3-116d-479c-b762-0f6c9d62aedb";
const INGEST_KEY = "pk_project0_16173ef4ce5e1cb5e6788116";

let pulse_instance: Pulse | null = null;

const installBrowserHandlers = (p: Pulse): void => {
	window.addEventListener("error", (e: ErrorEvent) => {
		p.captureError(e.error ?? new Error(e.message), {
			source: "window.onerror",
			filename: e.filename,
			lineno: e.lineno,
			colno: e.colno,
		});
	});
	window.addEventListener("unhandledrejection", (e: PromiseRejectionEvent) => {
		p.captureError(e.reason ?? new Error("unhandledrejection"), {
			source: "unhandledrejection",
		});
	});
};

/** Lazy singleton init — safe to call repeatedly. */
export const initPulse = (): Pulse | null => {
	if (pulse_instance || typeof window === "undefined") return pulse_instance;
	pulse_instance = createPulse({
		project_id: PROJECT_ID,
		ingest_key: INGEST_KEY,
		endpoint: ENDPOINT,
		auto_pageview: true,
	});
	installBrowserHandlers(pulse_instance);
	return pulse_instance;
};

if (typeof window !== "undefined") {
	initPulse();
}
