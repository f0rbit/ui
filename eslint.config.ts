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
			// The hydration harness swaps console.error/warn for a capture while it hydrates: Solid's
			// dev build reports some hydration problems there instead of throwing.
			files: ["test/hydration.ts"],
			rules: { "no-console": "off" },
		},
		{
			// ESLint has no Astro parser here (oxlint still checks the frontmatter). Fixture sites are built
			// from a tarball elsewhere; the other two only type-resolve inside Astro.
			ignores: [
				"**/*.astro",
				"test/kit/starlight-site/**",
				"test/kit/plain-site/**",
				"test/kit/app/**",
				"src/starlight/pages.json.ts",
				"src/starlight/virtual.d.ts",
			],
		},
		{
			// The root tsconfig excludes the docs kit, so the project service can't find these files.
			// test/tsconfig.json includes them.
			files: ["src/starlight/**/*.{ts,tsx}", "src/landing/**/*.ts"],
			languageOptions: {
				parserOptions: {
					projectService: false,
					project: "./test/tsconfig.json",
				},
			},
		},
		{
			// Components shipped as source must use the built library: compiling its source in a
			// consumer's build breaks hydration.
			files: ["src/starlight/**/*.tsx"],
			rules: { "no-restricted-imports": "off" },
		},
	],
});
