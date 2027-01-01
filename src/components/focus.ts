/**
 * Focus for a move made by a key. WebKit shows no ring on a scripted focus that follows a
 * defaultPrevented keydown unless asked. Never use it for pointer-caused moves.
 */
export const focusByKey = (element: HTMLElement | null | undefined, options: FocusOptions = {}): void => {
	const asked: FocusOptions & { focusVisible: boolean } = { ...options, focusVisible: true };
	element?.focus(asked);
};
