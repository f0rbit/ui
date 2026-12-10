#!/usr/bin/env bash
# Format only the given files: `bun run fmt:files src/components/button.tsx ...`
set -euo pipefail

if [ "$#" -eq 0 ]; then
	echo "usage: bun run fmt:files <path>..." >&2
	exit 2
fi

bunx oxfmt "$@"
