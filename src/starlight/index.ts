/**
 * `@f0rbit/ui/starlight`. May break in minor releases until Starlight reaches 1.0.
 */
import { fileURLToPath } from "node:url";
import type { StarlightPlugin } from "@astrojs/starlight/types";
import { resolveConfig, virtualModules, type DocsKitConfig } from "./config";

export type { DocsKitConfig, DocsLink } from "./config";

const overrides = [
	"Head",
	"SiteTitle",
	"PageTitle",
	"Footer",
	"ThemeSelect",
	"Search",
	"PageSidebar",
	"TwoColumnContent",
];

const components = Object.fromEntries(overrides.map((name) => [name, `@f0rbit/ui/starlight/${name}.astro`]));

export const docsKit = (config: DocsKitConfig): StarlightPlugin => ({
	name: "@f0rbit/ui/docs-kit",
	hooks: {
		"config:setup": async ({
			config: site,
			astroConfig: astro_config,
			updateConfig: update_starlight,
			addIntegration: add_integration,
		}) => {
			const resolved = await resolveConfig(config, fileURLToPath(astro_config.root));
			if (!resolved.ok) return Promise.reject(new Error(resolved.error));
			const modules = virtualModules({ config: resolved.value, sidebar: site.sidebar ?? [] });
			update_starlight({
				// The site's entries come last so that they win.
				components: { ...components, ...site.components },
				// The page jump palette is a library component, so every site needs the library's styles.
				customCss: ["@f0rbit/ui/styles", "@f0rbit/ui/styles/docs-kit", ...(site.customCss ?? [])],
			});
			add_integration({
				name: "@f0rbit/ui/docs-kit",
				hooks: {
					"astro:config:setup": ({ updateConfig: update_astro, injectRoute: inject_route }) => {
						update_astro({ compressHTML: true, scopedStyleStrategy: "where", vite: { plugins: [modules] } });
						inject_route({
							pattern: "/docs-kit/pages.json",
							entrypoint: "@f0rbit/ui/starlight/pages.json",
							prerender: true,
						});
					},
				},
			});
		},
	},
});
