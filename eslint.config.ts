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
			// Phase 0 spike (temporary, deleted in task 1.5): the spike barrel and
			// case files exist to prove the toolchain mid-port; their JSX types
			// churn with every Phase 1 unit landing around them, so linting them
			// is noise until the port closes and they fold back into test/.
			ignores: ["spike/**"],
		},
		{
			// The hydration harness swaps console.error/warn for a capture while it hydrates: Solid's
			// dev build reports some hydration problems there instead of throwing.
			files: ["test/hydration.ts"],
			rules: { "no-console": "off" },
		},
	],
});
