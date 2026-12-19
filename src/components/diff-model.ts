/**
 * DiffView's pure model: a unified-patch parser, a Myers line diff and context
 * collapse. Everything here is a function of its arguments only, so the server
 * and the client derive identical rows and hydration keys never drift.
 */

export type DiffLine =
	| { kind: "context"; oldNumber: number; newNumber: number; text: string }
	| { kind: "added"; newNumber: number; text: string }
	| { kind: "removed"; oldNumber: number; text: string };

/** A collapsed run of unchanged lines. `start` is the hidden run's first absolute index. */
export type DiffFold = { kind: "fold"; count: number; start: number };

export type DiffEntry = DiffLine | DiffFold;

const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

const stripCr = (line: string): string => (line.endsWith("\r") ? line.slice(0, -1) : line);

/** `before`/`after` split into lines; a trailing newline does not add a phantom empty line. */
const splitLines = (text: string): string[] => {
	if (text === "") return [];
	const lines = text.split("\n").map(stripCr);
	return text.endsWith("\n") && lines.length > 1 ? lines.slice(0, -1) : lines;
};

/**
 * Parse a unified patch into ordered lines. Handles multiple hunks, `\ No
 * newline at end of file` markers and CRLF patches; everything before the
 * first `@@` header (diff/index/---/+++ boilerplate) is ignored.
 */
export function parseUnifiedDiff(patch: string): DiffLine[] {
	const lines: DiffLine[] = [];
	let old_number = 0;
	let new_number = 0;
	let in_hunk = false;
	for (const raw of patch.split("\n")) {
		const text = stripCr(raw);
		const header = HUNK_HEADER.exec(text);
		if (header) {
			in_hunk = true;
			old_number = Number(header[1]);
			new_number = Number(header[3]);
			continue;
		}
		if (!in_hunk || text === "" || text.startsWith("\\")) continue;
		const body = text.slice(1);
		if (text.startsWith("+")) {
			lines.push({ kind: "added", newNumber: new_number, text: body });
			new_number += 1;
		} else if (text.startsWith("-")) {
			lines.push({ kind: "removed", oldNumber: old_number, text: body });
			old_number += 1;
		} else if (text.startsWith(" ")) {
			lines.push({ kind: "context", oldNumber: old_number, newNumber: new_number, text: body });
			old_number += 1;
			new_number += 1;
		}
	}
	return lines;
}

type Edit = { kind: "context"; a: number; b: number } | { kind: "added"; b: number } | { kind: "removed"; a: number };

/** Myers O(ND) shortest edit script over whole lines. */
function myersEdits(a: readonly string[], b: readonly string[]): Edit[] {
	const n = a.length;
	const m = b.length;
	if (n === 0 && m === 0) return [];
	if (n === 0) return b.map((_, b_index) => ({ kind: "added", b: b_index }));
	if (m === 0) return a.map((_, a_index) => ({ kind: "removed", a: a_index }));

	const offset = n + m;
	const maxD = n + m;
	const trace: Int32Array[] = [];
	// v[k + offset] = the furthest x reachable on diagonal k; v starts all 0 and
	// v[offset + 1] = 0 seeds the empty path.
	const v = new Int32Array(2 * maxD + 2);
	for (let d = 0; d <= maxD; d++) {
		// Only diagonals -d-1..d+1 are ever read back for this step, so keep just that band
		// (a fully disjoint pair would otherwise snapshot the whole array D times).
		trace.push(v.slice(offset - d - 1, offset + d + 2));
		for (let k = -d; k <= d; k += 2) {
			let x: number;
			if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) {
				x = v[offset + k + 1];
			} else {
				x = v[offset + k - 1] + 1;
			}
			let y = x - k;
			while (x < n && y < m && a[x] === b[y]) {
				x += 1;
				y += 1;
			}
			v[offset + k] = x;
			if (x >= n && y >= m) return backtrack(trace, a.length, b.length);
		}
	}
	return backtrack(trace, a.length, b.length);
}

function backtrack(trace: readonly Int32Array[], n: number, m: number): Edit[] {
	const edits: Edit[] = [];
	let x = n;
	let y = m;
	for (let d = trace.length - 1; d >= 0; d--) {
		const v = trace[d];
		const base = d + 1; // v[base + k] is diagonal k of the stored band
		const k = x - y;
		const prevK = k === -d || (k !== d && v[base + k - 1] < v[base + k + 1]) ? k + 1 : k - 1;
		const prevX = v[base + prevK];
		const prevY = prevX - prevK;
		while (x > prevX && y > prevY) {
			x -= 1;
			y -= 1;
			edits.push({ kind: "context", a: x, b: y });
		}
		if (d > 0) {
			if (x === prevX) {
				y -= 1;
				edits.push({ kind: "added", b: y });
			} else {
				x -= 1;
				edits.push({ kind: "removed", a: x });
			}
		}
	}
	return edits.toReversed();
}

/** Normalize each change region to git order: every removed line, then its added lines. */
const normalizeRegions = (edits: readonly Edit[]): Edit[] => {
	const out: Edit[] = [];
	let removed: Edit[] = [];
	let added: Edit[] = [];
	const flush = () => {
		out.push(...removed, ...added);
		removed = [];
		added = [];
	};
	for (const edit of edits) {
		if (edit.kind === "context") {
			flush();
			out.push(edit);
		} else if (edit.kind === "removed") {
			removed.push(edit);
		} else {
			added.push(edit);
		}
	}
	flush();
	return out;
};

/**
 * Line diff of `before` → `after`. Every change region is emitted removed-first
 * (git order), so a removed line is adjacent to the added line that replaces it.
 */
export function diffLines(before: string, after: string): DiffLine[] {
	const a = splitLines(before);
	const b = splitLines(after);
	const lines: DiffLine[] = [];
	let old_number = 1;
	let new_number = 1;
	for (const edit of normalizeRegions(myersEdits(a, b))) {
		if (edit.kind === "context") {
			lines.push({ kind: "context", oldNumber: old_number, newNumber: new_number, text: a[edit.a] ?? "" });
			old_number += 1;
			new_number += 1;
		} else if (edit.kind === "removed") {
			lines.push({ kind: "removed", oldNumber: old_number, text: a[edit.a] ?? "" });
			old_number += 1;
		} else {
			lines.push({ kind: "added", newNumber: new_number, text: b[edit.b] ?? "" });
			new_number += 1;
		}
	}
	return lines;
}

/**
 * Collapse runs of unchanged lines longer than `2 × context` behind a fold
 * entry that keeps `context` lines on each side of a change (the first `context`
 * for a trailing run, the last `context` for a leading one). Folds stay apart:
 * each run folds independently, so their leftover context simply reads as one
 * longer unchanged stretch when two folds are adjacent.
 */
export function collapseContext(lines: readonly DiffLine[], context: number): DiffEntry[] {
	const entries: DiffEntry[] = [];
	let run: Array<{ line: DiffLine; index: number }> = [];
	let saw_change = false;
	const flush = (has_before: boolean, has_after: boolean) => {
		if (run.length > 2 * context) {
			// A leading run keeps its LAST context lines (they hug the following change), a
			// trailing run its FIRST ones; a middle run keeps both ends.
			const head = has_before ? run.slice(0, context) : [];
			const tail = has_after ? run.slice(run.length - context) : [];
			const hiddenCount = run.length - head.length - tail.length;
			const hiddenStart = (head.at(0)?.index ?? run[0].index) + head.length;
			entries.push(
				...head.map((kept) => kept.line),
				{ kind: "fold", count: hiddenCount, start: hiddenStart },
				...tail.map((kept) => kept.line),
			);
		} else {
			entries.push(...run.map((kept) => kept.line));
		}
		run = [];
	};
	for (let index = 0; index < lines.length; index++) {
		const line = lines[index];
		if (line.kind === "context") {
			run.push({ line, index });
			continue;
		}
		flush(saw_change, true);
		entries.push(line);
		saw_change = true;
	}
	flush(saw_change, false);
	return entries;
}
