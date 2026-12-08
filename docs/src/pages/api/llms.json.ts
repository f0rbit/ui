import type { APIRoute } from "astro";
import { components } from "../../data/components";
import pkg from "../../../../package.json";

export const GET: APIRoute = () => {
	const data = {
		library: "@f0rbit/ui",
		version: pkg.version,
		description: "A minimal, composable UI component library for SolidJS",
		installation: {
			command: "bun add @f0rbit/ui",
			imports: ['import "@f0rbit/ui/styles";', 'import { Button, Card, Modal } from "@f0rbit/ui";'],
		},
		components: components.map(c => ({
			name: c.name,
			description: c.description,
			import: c.importStatement,
			props: c.props.map(p => ({
				name: p.name,
				type: p.type,
				default: p.default,
				required: !p.default,
				description: p.description,
			})),
			examples: c.examples.map(e => ({
				title: e.title,
				code: e.code,
			})),
		})),
		css: {
			tokens: {
				colors: ["--bg", "--bg-alt", "--border", "--fg", "--fg-muted", "--fg-subtle", "--fg-faint", "--accent", "--success-bg", "--success-fg", "--success-border", "--error-bg", "--error-fg", "--error-border", "--warning-bg", "--warning-fg", "--warning-border", "--info-bg", "--info-fg", "--info-border"],
				spacing: ["--space-2xs", "--space-xs", "--space-sm", "--space-ms", "--space-md", "--space-lg", "--space-xl"],
				typography: ["--font", "--font-mono", "--text-sm", "--text-base", "--text-lg", "--text-xl"],
				other: ["--radius-sm", "--radius", "--radius-lg", "--radius-full", "--shadow-sm", "--shadow", "--shadow-lg", "--transition"],
			},
			utilities: {
				layout: [".stack", ".stack-sm", ".stack-lg", ".row", ".row-between", ".grid", ".grid-2", ".grid-3", ".center", ".cluster"],
				text: [".text-primary", ".text-muted", ".text-subtle", ".text-sm", ".text-lg", ".font-medium", ".font-bold", ".truncate"],
			},
		},
	};

	return new Response(JSON.stringify(data, null, 2), {
		headers: {
			"Content-Type": "application/json",
		},
	});
};
