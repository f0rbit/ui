/**
 * `@f0rbit/ui/starlight/check-samples`. May break in minor releases until Starlight reaches 1.0.
 */
import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import ts from "typescript";

export type SampleOptions = {
	/** Directory holding the site's MDX. */
	docs: string;
	/** TypeScript `paths` mapping the package's specifiers to the site's source. Relative targets
	 * start from the working directory. */
	paths: Record<string, string[]>;
};

export type SampleFinding = { file: string; line: number; message: string };

export type SampleReport = {
	/** `ts`, `typescript` and `tsx` blocks found. */
	samples: number;
	/** Blocks that were type checked. */
	checked: number;
	/** Blocks marked `nocheck`. */
	skipped: number;
	/** Blocks that are not valid TypeScript on their own, so were not type checked. Not failures. */
	unparsed: readonly SampleFinding[];
	findings: readonly SampleFinding[];
};

type Fence = { line: number; info: string; marker: string; indent: number; body: readonly string[] };
type Page = { file: string; fences: readonly Fence[]; unclosed: Fence | undefined };
type Sample = { file: string; line: number; name: string; code: string; skip: boolean };
type Files = ReadonlyMap<string, string>;
type Specifier = { name: string; exports: ReadonlySet<string> | undefined };

const opening = /^(\s*)(`{3,}|~{3,})[ \t]*(.*)$/;
const extensions: Readonly<Partial<Record<string, string>>> = { ts: "ts", typescript: "ts", tsx: "tsx" };

// Names a fragment may leave undeclared: cannot find name, namespace, or a lib or test global.
const unknownName = new Set([2304, 2503, 2552, 2580, 2581, 2582, 2583, 2584, 2591, 2592, 2593, 18004]);
// Signature-only blocks: an implementation is missing.
const signatureOnly = new Set([2389, 2390, 2391]);
const missingModule = new Set([2307, 2792]);
// Sibling JSX elements. TypeScript reports it and still builds the right tree, so they are checked
// where they stand.
const adjacentJsx = 2657;

// Globals of the DOM lib that a sample more likely means as a name of its own. Nothing structural
// tells these apart from `window` or `fetch`, so they are listed.
const localNames = new Set([
	"close",
	"closed",
	"event",
	"external",
	"find",
	"focus",
	"blur",
	"frames",
	"length",
	"name",
	"open",
	"origin",
	"parent",
	"print",
	"screen",
	"scroll",
	"self",
	"status",
	"stop",
	"top",
]);

const AMBIENT = `declare module "*.astro" {
	const component: (props: Record<string, unknown>) => unknown;
	export default component;
}
`;

const closes = (fence: Fence, text: string): boolean => {
	const trimmed = text.trim();
	return trimmed.startsWith(fence.marker) && trimmed === fence.marker.charAt(0).repeat(trimmed.length);
};

const scan = (file: string, text: string): Page =>
	text.split(/\r?\n/).reduce<Page>(
		(page, raw, index) => {
			const open = page.unclosed;
			if (open === undefined) {
				const found = opening.exec(raw);
				if (found === null) return page;
				const [, indent = "", marker = "", info = ""] = found;
				return { ...page, unclosed: { line: index + 1, info, marker, indent: indent.length, body: [] } };
			}
			if (closes(open, raw)) return { file, fences: [...page.fences, open], unclosed: undefined };
			const line = raw.slice(0, open.indent).trim() === "" ? raw.slice(open.indent) : raw;
			return { ...page, unclosed: { ...open, body: [...open.body, line] } };
		},
		{ file, fences: [], unclosed: undefined },
	);

const samplesOf = ({ file, fences }: Page): readonly Sample[] =>
	fences.flatMap((fence) => {
		const [language = "", ...meta] = fence.info.trim().split(/\s+/);
		const extension = extensions[language];
		if (extension === undefined) return [];
		const name = `${file}.${String(fence.line)}.sample.${extension}`;
		return [{ file, line: fence.line, name, code: fence.body.join("\n"), skip: meta.includes("nocheck") }];
	});

const listPages = (docs: string): Promise<readonly string[]> =>
	readdir(docs, { recursive: true }).then(
		(entries) =>
			entries
				.filter((entry) => /\.mdx?$/.test(entry) && !entry.split(/[\\/]/).includes("node_modules"))
				.map((entry) => join(docs, entry))
				.toSorted(),
		() => [],
	);

const compilerOptions = (paths: SampleOptions["paths"]): ts.CompilerOptions => ({
	target: ts.ScriptTarget.ESNext,
	module: ts.ModuleKind.ESNext,
	moduleResolution: ts.ModuleResolutionKind.Bundler,
	lib: ["lib.esnext.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
	jsx: ts.JsxEmit.Preserve,
	jsxImportSource: "@solidjs/web",
	strict: true,
	// A callback passed to a name the fragment never declares has no type to infer from.
	noImplicitAny: false,
	noEmit: true,
	skipLibCheck: true,
	esModuleInterop: true,
	resolveJsonModule: true,
	paths: Object.fromEntries(
		Object.entries(paths).map(([name, targets]) => [name, targets.map((target) => resolve(target))]),
	),
});

/** A program over in-memory `files`, which resolve imports from the directory their name puts them in. */
const createProgram = (options: ts.CompilerOptions, cwd: string) => {
	const host = ts.createCompilerHost(options);
	const cache = new Map<string, ts.SourceFile | undefined>();
	return (files: Files): ts.Program =>
		ts.createProgram([...files.keys()], options, {
			...host,
			getCurrentDirectory: () => cwd,
			fileExists: (name) => files.has(name) || host.fileExists(name),
			readFile: (name) => files.get(name) ?? host.readFile(name),
			getSourceFile: (name, version) => {
				const text = files.get(name);
				if (text !== undefined) return ts.createSourceFile(name, text, version, true);
				if (!cache.has(name)) cache.set(name, host.getSourceFile(name, version));
				return cache.get(name);
			},
		});
};

const lineOf = (diagnostic: ts.DiagnosticWithLocation): number =>
	diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line;

const spanOf = (diagnostic: ts.Diagnostic): string =>
	diagnostic.file?.text.slice(diagnostic.start, (diagnostic.start ?? 0) + (diagnostic.length ?? 0)) ?? "";

const findingFor = (sample: Sample, diagnostic: ts.Diagnostic): SampleFinding => ({
	file: sample.file,
	// The code starts on the line after the fence, and TypeScript counts from 0.
	line:
		diagnostic.file === undefined || diagnostic.start === undefined
			? sample.line
			: sample.line + 1 + lineOf(diagnostic as ts.DiagnosticWithLocation),
	message: `TS${String(diagnostic.code)}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")}`,
});

const diagnose = (program: ts.Program, name: string): readonly ts.Diagnostic[] => {
	const source = program.getSourceFile(name);
	return source === undefined ? [] : program.getSemanticDiagnostics(source);
};

const isFailure = (diagnostic: ts.Diagnostic): boolean => {
	if (unknownName.has(diagnostic.code) || signatureOnly.has(diagnostic.code)) return false;
	// A relative or aliased module belongs to the reader's project, not to this one.
	return !(missingModule.has(diagnostic.code) && /^["'](?:\.|~\/|@\/)/.test(spanOf(diagnostic)));
};

const descendants = (node: ts.Node): readonly ts.Node[] => [node, ...node.getChildren().flatMap(descendants)];

const isProperty = (node: ts.Identifier): boolean =>
	(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) ||
	(ts.isQualifiedName(node.parent) && node.parent.right === node);

/** The listed names that `name` leaves to the DOM lib. A sample's own declaration, or a property such
 * as `window.open`, is not one. */
const borrowed = (program: ts.Program, name: string): readonly string[] => {
	const source = program.getSourceFile(name);
	if (source === undefined) return [];
	const checker = program.getTypeChecker();
	const symbolOf = (node: ts.Identifier) =>
		ts.isShorthandPropertyAssignment(node.parent)
			? checker.getShorthandAssignmentValueSymbol(node.parent)
			: checker.getSymbolAtLocation(node);
	const isGlobal = (declaration: ts.Declaration) =>
		(ts.isVariableDeclaration(declaration) || ts.isFunctionDeclaration(declaration)) &&
		program.isSourceFileDefaultLibrary(declaration.getSourceFile());
	return descendants(source)
		.filter(ts.isIdentifier)
		.filter((node) => !isProperty(node))
		.filter((node) => localNames.has(node.text) && symbolOf(node)?.declarations?.some(isGlobal))
		.map((node) => node.text);
};

/** Each non-wildcard specifier of `paths`, with the names it exports. */
const specifiers = (
	build: (files: Files) => ts.Program,
	names: readonly string[],
	cwd: string,
): readonly Specifier[] => {
	const probe = join(cwd, "docs-kit-probe.ts");
	const code = names.map((name, index) => `import * as m${String(index)} from ${JSON.stringify(name)};`).join("\n");
	const program = build(new Map([[probe, code]]));
	const checker = program.getTypeChecker();
	const imports = program.getSourceFile(probe)?.statements.filter(ts.isImportDeclaration) ?? [];
	return names.map((name, index) => {
		const node = imports.at(index)?.moduleSpecifier;
		const symbol = node === undefined ? undefined : checker.getSymbolAtLocation(node);
		const exports = symbol && new Set(checker.getExportsOfModule(symbol).map((item) => item.name));
		return { name, exports };
	});
};

/** The sample as a module, importing whatever it uses from the package without saying so. */
const complete = (sample: Sample, missing: ReadonlySet<string>, known: readonly Specifier[]): string => {
	const imports = known.map(({ name, exports }, index) => {
		const earlier = known.slice(0, index);
		const wanted = [...missing].filter((id) => exports?.has(id) && !earlier.some((one) => one.exports?.has(id)));
		return wanted.length === 0 ? "" : `import { ${wanted.join(", ")} } from ${JSON.stringify(name)};`;
	});
	// A name nothing exports must still hide the DOM global of the same name.
	const locals = [...missing]
		.filter((id) => localNames.has(id) && !known.some(({ exports }) => exports?.has(id)))
		.map((id) => `declare var ${id}: any;`);
	// Appended, so that the sample's own line numbers hold.
	return [sample.code, ...imports.filter((line) => line !== ""), ...locals, "export {};"].join("\n");
};

const check = (samples: readonly Sample[], options: SampleOptions) => {
	const cwd = resolve(options.docs);
	const build = createProgram(compilerOptions(options.paths), cwd);
	const ambient = [join(cwd, "docs-kit-ambient.d.ts"), AMBIENT] as const;

	const parse = build(new Map(samples.map((sample) => [sample.name, sample.code])));
	const syntax = new Map(
		samples.map((sample) => {
			const source = parse.getSourceFile(sample.name);
			const errors = source === undefined ? [] : parse.getSyntacticDiagnostics(source);
			return [sample.name, errors.find((error) => error.code !== adjacentJsx)];
		}),
	);
	const unparsed = samples.flatMap((sample) => {
		const error = syntax.get(sample.name);
		return error === undefined ? [] : [findingFor(sample, error)];
	});
	const parsed = samples.filter((sample) => syntax.get(sample.name) === undefined);

	const known = specifiers(
		build,
		Object.keys(options.paths).filter((name) => !name.includes("*")),
		cwd,
	);
	const first = build(
		new Map([ambient, ...parsed.map((sample) => [sample.name, `${sample.code}\nexport {};`] as const)]),
	);
	const completed = new Map([
		ambient,
		...parsed.map((sample) => {
			const unknown = diagnose(first, sample.name).filter((diagnostic) => unknownName.has(diagnostic.code));
			const missing = new Set([...unknown.map(spanOf), ...borrowed(first, sample.name)]);
			return [sample.name, complete(sample, missing, known)] as const;
		}),
	]);
	const second = build(completed);
	const errors = parsed.flatMap((sample) =>
		diagnose(second, sample.name)
			.filter(isFailure)
			.map((diagnostic) => findingFor(sample, diagnostic)),
	);
	const unresolved = known
		.filter(({ exports }) => exports === undefined)
		.map(({ name }) => ({ file: options.docs, line: 0, message: `cannot resolve "${name}" from paths` }));
	return { checked: parsed.length, unparsed, findings: [...unresolved, ...errors] };
};

/** Type checks every `ts` and `tsx` block of a site's pages, each on its own. */
const checkSamples = async (options: SampleOptions): Promise<SampleReport> => {
	const files = await listPages(options.docs);
	const pages = await Promise.all(files.map(async (file) => scan(resolve(file), await readFile(file, "utf8"))));
	const samples = pages.flatMap(samplesOf);
	const wanted = samples.filter((sample) => !sample.skip);
	const skipped = samples.length - wanted.length;
	const result = check(wanted, options);
	const unclosed = pages.flatMap(({ file, unclosed: fence }) =>
		fence === undefined ? [] : [{ file, line: fence.line, message: "code fence is never closed" }],
	);
	const nothing = (message: string) => [{ file: options.docs, line: 0, message }];
	const empty = () => {
		if (files.length === 0) return nothing("no .md or .mdx pages found: nothing was checked");
		if (result.checked > 0) return [];
		const counts = `${String(skipped)} skipped, ${String(result.unparsed.length)} unparsed`;
		return nothing(`no ts or tsx samples were type checked (${counts})`);
	};
	return {
		samples: samples.length,
		checked: result.checked,
		skipped,
		unparsed: result.unparsed,
		findings: [...unclosed, ...result.findings, ...empty()],
	};
};

export { checkSamples as check_samples };
