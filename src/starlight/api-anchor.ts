const HEADING = "h2, h3, h4, h5, h6";

/**
 * The element a hash names, and the heading it belongs to: itself, the one it sits in, or for an old
 * anchor written above a heading (`<span id>`), the next one. The page title belongs to none.
 */
export const anchorOf = (hash: string) => {
	const nodes = [...document.querySelectorAll(`[id], ${HEADING}`)];
	// Compared as URLs, so that a percent-encoded hash needs no decoding.
	const index = nodes.findIndex((node) => node.id !== "" && new URL(`#${node.id}`, window.location.href).hash === hash);
	const target = nodes.at(index);
	if (index === -1 || !target || target.tagName === "H1") return undefined;
	const heading = target.closest(HEADING) ?? nodes.slice(index).find((node) => node.matches(HEADING));
	return heading && { target, heading };
};
