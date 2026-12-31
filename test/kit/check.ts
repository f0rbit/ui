import type { BrowserContextOptions, Page } from "playwright";

export type BrowserName = "chromium" | "webkit" | "firefox";

/** A fresh page in its own context; pass options for viewport, colour scheme or `javaScriptEnabled`. */
export type OpenPage = (options?: BrowserContextOptions) => Promise<Page>;

/**
 * What each file in `test/kit/checks/` default-exports. `base_url` is the served fixture's root,
 * including its base path, and `browser` is for expecting what an engine does differently.
 * Returns one line per failure; an empty list is a pass.
 */
export type Check = (open: OpenPage, base_url: string, browser: BrowserName) => Promise<readonly string[]>;
