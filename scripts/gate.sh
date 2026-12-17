#!/usr/bin/env bash
# Full local verification, fail-fast, in CI's order:
# lint-config drift → typecheck → docs typecheck → test → ssr smoke → hydration → generated-docs drift → lint → fmt:check → build.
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

step "lint config drift" bunx f0rbit-lint check
step "typecheck" bun run typecheck
step "typecheck docs" bun run typecheck:docs
step "test" bun test
step "ssr smoke" bun run test:ssr
step "hydration" bun run test:hydration
step "generated docs drift" bun run check:docs
step "lint" bun run lint
step "lint:sh" bun run lint:sh
step "fmt:check" bun run fmt:check
step "build" bun run build

echo "── gate: passed in $((SECONDS - started))s"
