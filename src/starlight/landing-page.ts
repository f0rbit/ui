const fenced = /^[ \t]*(`{3,}|~{3,})[\s\S]*?^[ \t]*\1[ \t]*$/gm;
const imported = /^import\s+(\w+)\s+from\s+["']@f0rbit\/ui\/landing\/Landing\.astro["']/m;

/**
 * True for a page whose source imports the `Landing` block and renders it, so its `Hero` is the page
 * title. Anything else keeps Starlight's title: a second heading shows, a missing one would not.
 */
export const rendersLanding = (body: string): boolean => {
	const source = body.replace(fenced, "");
	const name = imported.exec(source)?.[1];
	return name !== undefined && new RegExp(`<${name}[\\s/>]`).test(source);
};
