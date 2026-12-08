#!/usr/bin/env bash
# Lint + format-check only the given files: `bun run lint:files src/components/button.tsx ...`
set -euo pipefail

if [ "$#" -eq 0 ]; then
	echo "usage: bun run lint:files <path>..." >&2
	exit 2
fi

bunx oxlint "$@"
bunx eslint "$@"
bunx oxfmt --check "$@"
