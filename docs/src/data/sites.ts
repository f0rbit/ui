export type Site = { readonly title: string; readonly href: string; readonly detail: string };

const production = [
	{
		title: "Media Timeline",
		href: "https://media.devpad.tools",
		detail: "Aggregate activity from GitHub, Reddit, Twitter and more into a unified timeline.",
	},
	{ title: "devpad blog", href: "https://blog.devpad.tools", detail: "Technical writing and project updates." },
	{ title: "devpad", href: "https://devpad.tools", detail: "Developer tools and utilities." },
];

const projects: readonly Site[] = [
	{ title: "corpus", href: "https://f0rbit.github.io/corpus/", detail: "Versioned snapshots and lineage." },
	{ title: "forge", href: "https://f0rbit.github.io/forge/", detail: "Replay controls and API reference." },
	{ title: "runbook", href: "https://f0rbit.github.io/runbook/", detail: "Workflow trace inspection." },
	{ title: "echo", href: "https://f0rbit.github.io/echo/", detail: "Playable dungeon subsystems." },
];

export const builtWith: readonly Site[] = [
	...production.map((site) => ({ ...site, detail: `In production · ${site.detail}` })),
	...projects,
];
