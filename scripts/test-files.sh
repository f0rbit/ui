#!/usr/bin/env bash
# Run bun test on only the given files: `bun run test:files src/components/button.test.tsx ...`
set -euo pipefail

if [ "$#" -eq 0 ]; then
	echo "usage: bun run test:files <path>..." >&2
	exit 2
fi

# --timeout: Bun's bunfig `[test] timeout` key is silently ignored
# (oven-sh/bun#7789), so the per-test default must come from the CLI flag.
bun test --timeout 20000 "$@"
