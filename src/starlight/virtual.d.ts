// Modules served by docsKit. They only resolve inside an Astro build; a .ts or .tsx file that
// imports one adds `/// <reference path="./virtual.d.ts" />`.

declare module "virtual:f0rbit-docs/config" {
	const config: import("./config").ResolvedConfig;
	export default config;
}

declare module "virtual:f0rbit-docs/sidebar" {
	/** The site's `sidebar` config, as written; `[]` when it has none. */
	const sidebar: NonNullable<import("@astrojs/starlight/types").StarlightUserConfig["sidebar"]>;
	export default sidebar;
}
