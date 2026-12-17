import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import solidJs from "@astrojs/solid-js";

export default defineConfig({
	site: "https://f0rbit.github.io",
	base: "/ui",
	// Astro 7 flipped the compressHTML default to "jsx" (React-style whitespace
	// stripping between inline elements). Keep the HTML-aware behaviour the site's
	// inline-element markup was written against.
	compressHTML: true,
	// Starlight 0.43 no longer forces the "where" scoped-style strategy. Keep it so
	// the relative specificity of these scoped styles vs the library CSS is unchanged.
	scopedStyleStrategy: "where",
	integrations: [
		solidJs(),
		starlight({
			title: "@f0rbit/ui",
			customCss: ["./src/styles/custom.css"],
			components: {
				ThemeSelect: "./src/components/ThemeSelect.astro",
				PageTitle: "./src/components/PageTitle.astro",
				SiteTitle: "./src/components/SiteTitle.astro",
				Footer: "./src/components/Footer.astro",
				Head: "./src/components/Head.astro",
			},
			social: [{ icon: "github", label: "GitHub", href: "https://github.com/f0rbit/ui" }],
			head: [
				{
					tag: "meta",
					attrs: {
						property: "og:image",
						content: "/ui/og-image.png",
					},
				},
				{
					tag: "meta",
					attrs: {
						name: "google-site-verification",
						content: "3ilm2YAZDrg4jakb38CkhoubqHXKA_o4mMh4tFYCVls",
					},
				},
			],
			sidebar: [
				{
					label: "Getting Started",
					items: [
						{ label: "Installation", slug: "getting-started/installation" },
						{ label: "TypeScript", slug: "getting-started/typescript" },
						{ label: "Theming", slug: "getting-started/theming" },
						{ label: "Troubleshooting", slug: "getting-started/troubleshooting" },
						{ label: "Upgrading to 1.0", slug: "getting-started/upgrading-to-1" },
					],
				},
				// Starlight 0.39: autogenerate configs are entries inside an `items` array.
				{
					label: "Components",
					items: [{ autogenerate: { directory: "components" } }],
				},
				{
					label: "Guides",
					items: [{ label: "Forms", slug: "guides/forms" }],
				},
				{
					label: "Patterns",
					items: [
						{ label: "Loading States", slug: "patterns/loading-states" },
						{ label: "Modal Patterns", slug: "patterns/modals" },
						{ label: "Error Handling", slug: "patterns/error-handling" },
					],
				},
				{
					label: "CSS",
					items: [
						{ label: "Design Tokens", slug: "css/tokens" },
						{ label: "Utilities", slug: "css/utilities" },
						{ label: "Prose", slug: "css/prose" },
					],
				},
				{
					label: "Resources",
					items: [
						{ label: "LLM Documentation", slug: "llms" },
						{ label: "OpenCode Setup", slug: "resources/opencode-setup" },
					],
				},
			],
		}),
	],
});
