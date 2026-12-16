import { defineConfig } from "astro/config";
import solidJs from "@astrojs/solid-js";

// The `compiler` option is left at its default ("native", the @solidjs/compiler
// route) — that is the path consumers take, and what the probe must prove.
export default defineConfig({
	integrations: [solidJs()],
});
