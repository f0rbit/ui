// URLs with a scheme, protocol-relative URLs, hashes, queries and dot-relative paths.
const untouched = /^(?:[a-z][a-z\d+.-]*:|\/\/|#|\?|\.\.?(?:\/|$))/i;

const joinBase = (base: string, path: string): string => {
	if (untouched.test(path)) return path;
	const root = base.replace(/\/+$/, "");
	const prefixed = path === root || ["/", "?", "#"].some((mark) => path.startsWith(`${root}${mark}`));
	// Only a leading slash can mean "already prefixed": `ui/x` under `/ui` is a page inside the site.
	if (path.startsWith("/") && prefixed) return path;
	return `${root}${path.startsWith("/") ? "" : "/"}${path}`;
};

export { joinBase as join_base };

export const href = (path: string): string => joinBase(import.meta.env.BASE_URL ?? "/", path);

export type DocsLink = { readonly label: string; readonly href: string };

/** True for a link that leaves the site: one with a scheme, or protocol-relative. */
export const external = (link: string): boolean => /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(link);

/** ↓ within the page, ↗ out of the site, → anywhere else in it. */
export const arrow = (link: string): "↓" | "↗" | "→" => {
	if (link.startsWith("#")) return "↓";
	return external(link) ? "↗" : "→";
};
