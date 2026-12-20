export type OtpCharset = "numeric" | "alphanumeric";

export type OtpSelection = { start: number; end: number };

export type OtpGroup = { offset: number; indexes: readonly number[] };

const patterns: Record<OtpCharset, RegExp> = {
	numeric: /[^0-9]/g,
	alphanumeric: /[^A-Za-z0-9]/g,
};

/** Drops every character the charset rejects (spaces, dashes, ...); alphanumeric also uppercases. */
export const sanitize = (text: string, charset: OtpCharset = "numeric"): string => {
	const kept = text.replace(patterns[charset], "");
	return charset === "alphanumeric" ? kept.toUpperCase() : kept;
};

/** Total slot count of a group list; non-positive and fractional sizes count as nothing. */
export const lengthOf = (groups: readonly number[]): number =>
	groups.reduce((sum, size) => sum + Math.max(0, Math.floor(size)), 0);

/** Each group with its first slot's offset and the slot indexes it holds. */
export const layoutOf = (groups: readonly number[]): OtpGroup[] => {
	const sizes = groups.map((size) => Math.max(0, Math.floor(size))).filter((size) => size > 0);
	return sizes.map((size, at) => {
		const offset = lengthOf(sizes.slice(0, at));
		return { offset, indexes: Array.from({ length: size }, (_, k) => offset + k) };
	});
};

/** The character shown in each slot, "" where the code is not filled yet. */
export const slotsOf = (value: string, length: number): string[] =>
	Array.from({ length }, (_, index) => value.charAt(index));

/**
 * Replaces the selection with `text` (typing and paste alike), then clips to `length`.
 * `caret` is where a collapsed caret lands afterwards.
 */
export const insertAt = (
	value: string,
	selection: OtpSelection,
	text: string,
	length: number,
): { value: string; caret: number } => {
	const start = Math.min(Math.max(0, selection.start), value.length);
	const end = Math.min(Math.max(start, selection.end), value.length);
	const next = (value.slice(0, start) + text + value.slice(end)).slice(0, length);
	return { value: next, caret: Math.min(start + text.length, next.length) };
};

/**
 * The selection a caret at `position` becomes: a character that exists is selected whole, so typing
 * replaces that slot; the append position stays collapsed.
 */
export const caretSelection = (value_length: number, position: number): OtpSelection => {
	const at = Math.min(Math.max(0, position), value_length);
	return at < value_length ? { start: at, end: at + 1 } : { start: value_length, end: value_length };
};

/**
 * The slots drawn as active: a collapsed caret maps to the one slot it sits in (the last slot once
 * the code is full), a range maps to the slots it covers. Null while unfocused or with no slots.
 */
export const activeRange = (
	value: string,
	selection: OtpSelection,
	length: number,
	focused: boolean,
): OtpSelection | null => {
	if (!focused || length <= 0) return null;
	const start = Math.min(Math.max(0, selection.start), value.length);
	const end = Math.min(Math.max(start, selection.end), value.length);
	if (start !== end) return { start, end };
	const slot = Math.min(start, length - 1);
	return { start: slot, end: slot + 1 };
};

/** True when the active range is one empty slot, the only place the fake caret is drawn. */
export const showsCaret = (value: string, range: OtpSelection | null): boolean =>
	range !== null && range.end - range.start === 1 && range.start >= value.length;
