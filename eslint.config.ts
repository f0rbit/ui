import { define_lint_config } from "@f0rbit/lint";

export default define_lint_config({
	naming: "camelCase",
	package_name: "@f0rbit/ui",
	tsconfig_root_dir: import.meta.dirname,
	// ui is bundler-resolved (tsup) — extensionless relative imports are the norm,
	// not the "add .js/.ts extensions" convention node-esm mode expects.
	module_resolution: "bundler",
	overrides: [
		{
			// tsup.config.ts is root-level TS like eslint.config.ts, but the factory's
			// projectService.allowDefaultProject only allowlists "eslint.config.ts" — it
			// isn't under tsconfig's "include": ["src/**/*"] either (rootDir: "src" means
			// adding it there would break the declaration build). Without this it's a
			// fatal "not found by the project service" parse error under the typed layer.
			// oxlint still covers it untyped; only the type-aware ESLint layer is excluded.
			ignores: ["tsup.config.ts"],
		},
		{
			// Temporary G6 consumer probe (deleted in task 3.2 once the real docs site runs on
			// Astro 7): the probe's Astro project has its own generated build output and
			// island sources linted by Astro's own tooling.
			ignores: ["spike/astro/**", "spike/probe.ts"],
		},
		{
			// The hydration harness swaps console.error/warn for a capture while it hydrates: Solid's
			// dev build reports some hydration problems there instead of throwing.
			files: ["test/hydration.ts"],
			rules: { "no-console": "off" },
		},
	],
});
