#!/usr/bin/env bash
# Full local verification, fail-fast, cheap checks first. `ci signoff` runs this; no GitHub job tests a PR.
set -euo pipefail

cd "$(dirname "$0")/.."

started=$SECONDS

step() {
	local name=$1
	shift
	local at=$SECONDS
	echo "── gate: ${name}"
	"$@"
	echo "── gate: ${name} ok ($((SECONDS - at))s)"
}

# docs/ typechecks against a COPY of this package, so refresh it from the dist/ just built
docs_install() {
	rm -rf docs/node_modules/@f0rbit/ui
	(cd docs && bun install --frozen-lockfile)
}

step "install" bun install --frozen-lockfile
step "fmt:check" bun run fmt:check
step "lint config drift" bunx f0rbit-lint check
step "lint:sh" bun run lint:sh
step "lint" bun run lint
step "typecheck" bun run typecheck
step "generated docs drift" bun run check:docs
step "ssr smoke" bun run test:ssr
step "hydration" bun run test:hydration
# --timeout: Bun's bunfig `[test] timeout` key is silently ignored
# (oven-sh/bun#7789), so the per-test default must come from the CLI flag.
step "test" bun test --timeout 20000
step "build" bun run build
# installs the packed tarball into temp copies of test/kit's sites; needs playwright's chromium and webkit
step "kit fixtures" bun test/kit/run.ts
step "docs install" docs_install
# astro check, which also generates the astro:content types a fresh checkout lacks
step "typecheck docs" bun run typecheck:docs
# after the install: samples resolve the site's dependencies from docs/node_modules
step "docs samples" bun scripts/check-docs-samples.ts
# fails on any internal link or anchor that doesn't resolve
step "docs build" bun run --cwd docs build
# the sources are covered by `test`; this reads what the site actually shows
step "docs glyphs" bun scripts/check-docs-glyphs.ts

echo "── gate: passed in $((SECONDS - started))s"
