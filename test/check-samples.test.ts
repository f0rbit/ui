import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { check_samples, type SampleReport } from "../src/starlight/check-samples";

const temps: string[] = [];

const lib = `export type Variant = "primary" | "ghost";
export type Options = { variant: Variant; onPick?: (value: number) => void };
export const create = (options: Options): string => options.variant;
export const label = "x";
`;

const fence = (code: string, info = "ts"): string => `\`\`\`${info}\n${code}\n\`\`\``;

const run = async (pages: Readonly<Record<string, string>>, specifier = "@acme/kit"): Promise<SampleReport> => {
	const dir = await mkdtemp(join(tmpdir(), "kit-samples-"));
	temps.push(dir);
	await Promise.all(
		Object.entries({ "lib.ts": lib, "docs/.keep": "", ...pages }).map(async ([path, text]) => {
			await mkdir(dirname(join(dir, path)), { recursive: true });
			await writeFile(join(dir, path), text);
		}),
	);
	return check_samples({ docs: join(dir, "docs"), paths: { [specifier]: [join(dir, "lib.ts")] } });
};

const sample = (code: string, info = "ts"): Promise<SampleReport> => run({ "docs/a.mdx": fence(code, info) });

const messages = (report: SampleReport): readonly string[] => report.findings.map((finding) => finding.message);

afterAll(() => Promise.all(temps.map((dir) => rm(dir, { recursive: true, force: true }))));

describe("check_samples: type errors", () => {
	test("a wrong import", async () => {
		const report = await sample(`import { creat } from "@acme/kit";\ncreat;`);
		expect(report.findings).toHaveLength(1);
		expect(messages(report).join()).toContain("creat");
	});

	test("a module that is not installed", async () => {
		const report = await sample(`import { create } from "@acme/nope";\ncreate;`);
		expect(messages(report).join()).toContain("TS2307");
	});

	test("a wrong option, with and without the import", async () => {
		const code = `create({ variant: "primry" });`;
		const written = await sample(`import { create } from "@acme/kit";\n${code}`);
		const added = await sample(code);
		expect([written, added].map((report) => report.findings.map((finding) => finding.line))).toEqual([[3], [2]]);
		expect(messages(added).join()).toContain("primry");
	});

	test("reports the MDX file and the real line", async () => {
		const page = [
			"---",
			"title: A",
			"---",
			"",
			"<Step>",
			"",
			'  ```tsx title="a.tsx"',
			`  import { create } from "@acme/kit";`,
			"",
			"  const n: number = create({ variant: 'ghost' });",
			"  ```",
			"",
			"</Step>",
		].join("\n");
		const report = await run({ "docs/guides/a.mdx": page });
		expect(report.findings).toHaveLength(1);
		expect(report.findings.at(0)?.file.endsWith("docs/guides/a.mdx")).toBe(true);
		expect(report.findings.at(0)?.line).toBe(10);
		expect(messages(report).join()).toStartWith("TS2322: ");
	});

	test("still reports type errors when another block does not parse", async () => {
		const page = [fence("const a = {"), fence(`const n: number = "x";`), fence("<A x= />", "tsx")].join("\n\n");
		const report = await run({ "docs/a.mdx": page });
		expect(report.findings.map((finding) => finding.line)).toEqual([6]);
		expect(report.unparsed.map((block) => block.line)).toEqual([2, 10]);
		expect(report).toMatchObject({ samples: 3, checked: 1, skipped: 0 });
	});

	test("reads ~~~ fences, .md pages and the typescript name", async () => {
		const report = await run({ "docs/a.md": `~~~typescript\nconst n: number = "x";\n~~~` });
		expect(report.findings).toHaveLength(1);
	});

	test("a fence that is never closed", async () => {
		const report = await run({ "docs/a.mdx": '```ts\nconst n: number = "x";' });
		expect(messages(report)).toContain("code fence is never closed");
	});
});

describe("check_samples: sibling JSX elements", () => {
	// A stand-in for the JSX runtime, so that the temp site needs nothing installed.
	const runtime = `export declare namespace JSX {
	type Element = unknown;
	type IntrinsicElements = { input: { size?: number }; b: { children?: unknown } };
}
`;
	const siblings = (code: string): Promise<SampleReport> =>
		run({ "docs/a.mdx": fence(code, "tsx"), "docs/node_modules/@solidjs/web/jsx-runtime.d.ts": runtime });
	const head = `import { create } from "@acme/kit";\nconst size = 1;\ncreate;\n`;

	test("a wrong prop on the second sibling, after imports and declarations", async () => {
		const report = await siblings(`${head}\n<input size={size} />\n<input size="big" />\n<b>bold</b>`);
		expect(report).toMatchObject({ checked: 1, unparsed: [] });
		// Fence on line 1, so the sample's sixth line is line 7.
		expect(report.findings.map((finding) => finding.line)).toEqual([7]);
		expect(messages(report).join()).toStartWith("TS2322: ");
	});

	test("accepts siblings with comments between them", async () => {
		const report = await siblings(`// one\n<input />\n\n{/* two */}\n<input />\n// three\n<input />;`);
		expect(report).toMatchObject({ checked: 1, unparsed: [], findings: [] });
	});

	test("checks what follows the siblings as code, not as JSX text", async () => {
		const report = await siblings(`<input />\n<input />\n\nconst n: number = "x";`);
		expect(report.findings.map((finding) => finding.line)).toEqual([5]);
	});

	test("a block with any other syntax error stays unparsed", async () => {
		const report = await siblings(`<input />\n<input />\nconst a = {`);
		expect(report).toMatchObject({ checked: 0 });
		expect(report.unparsed).toHaveLength(1);
	});
});

describe("check_samples: names that are also browser globals", () => {
	test.each(["open", "close", "name", "status", "event", "length", "top", "parent"])(
		"an undeclared %s is an unknown local",
		async (name) => {
			const code = `const flag: boolean = ${name};\nconst called: string = ${name}();\nconst box = { ${name} };\n${name} = 1;`;
			const report = await sample(code);
			expect(report.findings).toEqual([]);
		},
	);

	test("a sample's own declaration keeps its type", async () => {
		const report = await sample(`const open = 1;\nconst flag: boolean = open;\nwindow.open("x");`);
		expect(report.findings.map((finding) => finding.line)).toEqual([3]);
	});

	test.each([
		`window.nope();`,
		`window.open(1);`,
		`document.nope;`,
		`localStorage.getItem(1);`,
		`fetch(1);`,
		`const element: HTMLElement = "x";`,
	])("%s is still type checked", async (code) => {
		const report = await sample(code);
		expect(report.findings).toHaveLength(1);
	});
});

describe("check_samples: fragments", () => {
	test.each([
		["an unknown local name", `create({ variant: "ghost", onPick: handlePick });\nsave(draft);`],
		["a callback on an unknown value", `items.map((item) => item.name);`],
		["an unknown type and shorthand", `const user: User = { id };`],
		["a relative import", `import { api } from "./api";\napi.get();`],
		["a top-level await", `await load();`],
		["signatures with no body", `function save(value: string): void\nfunction load(): string`],
		["an exported name used as a type", `const options: Options = { variant: "ghost" };`],
	])("accepts %s", async (_, code) => {
		const report = await sample(code);
		expect(report.findings).toEqual([]);
		expect(report.checked).toBe(1);
	});

	test("accepts an import of an .astro component", async () => {
		const report = await sample(`import Hero from "@acme/kit/Hero.astro";\nHero;`);
		expect(report.findings).toEqual([]);
	});

	test("checks each block on its own", async () => {
		const report = await run({ "docs/a.mdx": `${fence("const a = 1;")}\n${fence("const a = 2;")}` });
		expect(report.findings).toEqual([]);
		expect(report.checked).toBe(2);
	});

	test("ignores other languages", async () => {
		const page = [fence("bun add x", "bash"), fence("const a = 1;"), "````md", fence(`const n: number = "x";`), "````"];
		const report = await run({ "docs/a.mdx": page.join("\n") });
		expect(report).toMatchObject({ samples: 1, checked: 1, findings: [] });
	});

	test("nocheck skips a block and is counted", async () => {
		const page = `${fence(`const n: number = "x";`, "ts nocheck")}\n${fence("const a = 1;")}`;
		const report = await run({ "docs/a.mdx": page });
		expect(report).toMatchObject({ samples: 2, checked: 1, skipped: 1, findings: [] });
	});
});

describe("check_samples: nothing checked is a finding", () => {
	test("no pages", async () => {
		const report = await run({});
		expect(messages(report)).toEqual(["no .md or .mdx pages found: nothing was checked"]);
	});

	test("no samples", async () => {
		const report = await run({ "docs/a.mdx": "# Title" });
		expect(messages(report)).toEqual(["no ts or tsx samples were type checked (0 skipped, 0 unparsed)"]);
	});

	test("every sample skipped", async () => {
		const report = await sample("const a = 1;", "ts nocheck");
		expect(messages(report)).toEqual(["no ts or tsx samples were type checked (1 skipped, 0 unparsed)"]);
	});

	test("a path that does not resolve", async () => {
		const report = await check_samples({ docs: import.meta.dirname, paths: { "@acme/kit": ["./nope.ts"] } });
		expect(messages(report)).toContain('cannot resolve "@acme/kit" from paths');
	});
});
