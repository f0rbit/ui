import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import solidJs from "@astrojs/solid-js";
import { docsKit } from "@f0rbit/ui/starlight";

const github = "https://github.com/f0rbit/ui";

export default defineConfig({
	site: "https://f0rbit.github.io",
	base: "/ui",
	integrations: [
		solidJs(),
		starlight({
			title: "@f0rbit/ui",
			plugins: [
				docsKit({
					name: "@f0rbit/ui",
					mark: "./src/assets/mark.svg",
					package: "../package.json",
					links: [
						{ label: "GitHub", href: github },
						{ label: "Docs", href: "/getting-started/installation" },
						{ label: "Components", href: "/components/button" },
					],
					// A static GitHub Pages build has no runtime env; pk_* ingest keys are write-only.
					analytics: {
						project: "project_09c20ae3-116d-479c-b762-0f6c9d62aedb",
						key: "pk_project0_16173ef4ce5e1cb5e6788116",
					},
				}),
			],
			customCss: ["./src/styles/custom.css"],
			social: [{ icon: "github", label: "GitHub", href: github }],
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
					items: [
						{ label: "Forms", slug: "guides/forms" },
						{ label: "Docs kit", slug: "guides/docs-kit" },
					],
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
