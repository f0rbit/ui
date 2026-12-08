/**
 * The README component list and llms.txt must name exactly the components
 * `src/index.tsx` exports. Parsed independently of scripts/component-catalog.js,
 * then the generator's own `--check` must also report no drift.
 */
import { describe, expect, test } from "bun:test";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const read = (path: string) => Bun.file(join(root, path)).text();

async function exportedComponents(): Promise<string[]> {
	const source = await read("src/index.tsx");
	return [...source.matchAll(/export\s*\{([^}]*)\}\s*from\s*"\.\/components\/[\w-]+"/g)]
		.flatMap((match) => (match.at(1) ?? "").split(","))
		.map((part) => part.trim())
		.filter((part) => /^[A-Z]/.test(part))
		.toSorted();
}

describe("component catalog", () => {
	test("README lists exactly the exported components", async () => {
		const readme = await read("README.md");
		const start = readme.indexOf("<!-- components:start");
		const end = readme.indexOf("<!-- components:end -->");
		expect(start).toBeGreaterThan(-1);
		const listed = [...readme.slice(start, end).matchAll(/`([A-Z]\w*)`/g)].map((match) => match.at(1)).toSorted();
		expect(listed).toEqual(await exportedComponents());
	});

	test("llms.txt lists exactly the exported components", async () => {
		const llms = await read("docs/public/llms.txt");
		const listed = [...llms.matchAll(/^\*\*Exports:\*\* (.*)$/gm)]
			.flatMap((match) => (match.at(1) ?? "").split(", "))
			.filter((name) => /^[A-Z]/.test(name))
			.toSorted();
		expect(listed).toEqual(await exportedComponents());
	});

	test("every exported module's primary component has a docs data entry (PropsTable, /llms.txt, /api/llms.json)", async () => {
		const index = await read("src/index.tsx");
		const primaries = [...index.matchAll(/export\s*\{([^}]*)\}\s*from\s*"\.\/components\/[\w-]+"/g)]
			.map((match) =>
				(match.at(1) ?? "")
					.split(",")
					.map((part) => part.trim())
					.find((part) => /^[A-Z]/.test(part)),
			)
			.filter((name) => name !== undefined);
		const data = await read("docs/src/data/components.ts");
		const documented = new Set([...data.matchAll(/^\t\tname: "([A-Z]\w*)",$/gm)].map((match) => match.at(1)));
		expect(primaries.filter((name) => !documented.has(name))).toEqual([]);
	});

	test("regenerating the docs produces no diff", () => {
		const result = Bun.spawnSync(["bun", "scripts/generate-llm-docs.js", "--check"], { cwd: root });
		expect(result.stderr.toString()).toBe("");
		expect(result.exitCode).toBe(0);
	});
});
