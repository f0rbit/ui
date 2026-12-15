#!/usr/bin/env bash
# Typecheck only the given files: runs every tsc project, keeps the diagnostics whose
# path is one of the arguments, and exits non-zero only when those paths have errors.
# `bun run typecheck:files src/components/button.tsx ...`
set -euo pipefail

if [ "$#" -eq 0 ]; then
	echo "usage: bun run typecheck:files <path>..." >&2
	exit 2
fi

diagnostics="$(mktemp)"
trap 'rm -f "$diagnostics"' EXIT

# tsc has no per-file mode. Each plain diagnostic line starts with "<path>(line,col):",
# so keep the lines whose path is one of the arguments, matched as a line-start ERE
# alternation (the dots in the paths match any char, which is harmless here).
pattern="$(printf '%s|' "$@")"
pattern="^(${pattern%|})\\("

found=0
for project in . test scripts; do
	# The project may have unrelated errors: tsc's non-zero exit only means "run it",
	# the filter decides what counts.
	bunx tsc --noEmit --pretty false -p "$project" >"$diagnostics" 2>&1 || true
	if kept="$(grep -E "$pattern" "$diagnostics")"; then
		found=1
		printf '%s\n' "$kept"
	fi
done

if [ "$found" -eq 0 ]; then
	echo "no type errors in the given files"
fi
exit "$found"
