/**
 * `bun test/kit/run.ts [--only <fixture|check>] [--browser <name>] [--keep]`: packs the built library,
 * installs the tarball into a temp copy of each fixture as a real site would, then builds, type checks and
 * drives them. Run `bun run build` first. `--only starlight|plain|app` runs one fixture; `--only <check>`
 * builds the Starlight fixture and runs that file of `checks/`. The checks run in Chromium then WebKit;
 * `--browser chromium|webkit|firefox` picks one.
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type Browser, type BrowserContext, chromium, firefox, webkit } from "playwright";
import { serveDist } from "../../scripts/site-shots";
import type { BrowserName, Check, OpenPage } from "./check";

type Failures = readonly string[];
type Step = () => Promise<Failures>;

const HERE = import.meta.dirname;
const ROOT = resolve(HERE, "../..");
const CHECKS = join(HERE, "checks");
const BASE = "/kit-fixture/";
const FIXTURES = { starlight: "starlight-site", plain: "plain-site", app: "app" };
type Fixture = keyof typeof FIXTURES;
const ENGINES = { chromium, webkit, firefox };
const DEFAULT_BROWSERS: readonly BrowserName[] = ["chromium", "webkit"];
const LAUNCH_TIMEOUT = 20_000;
type Launched = { name: BrowserName; browser: Browser };

const log = (line: string) => process.stdout.write(`${line}\n`);

const exec = async (cwd: string, command: string[]) => {
	const child = Bun.spawn(command, {
		cwd,
		env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1" },
		stdout: "pipe",
		stderr: "pipe",
	});
	const [out, err, code] = await Promise.all([
		new Response(child.stdout).text(),
		new Response(child.stderr).text(),
		child.exited,
	]);
	return { code, output: `${out}${err}` };
};

const run = async (cwd: string, ...command: string[]): Promise<Failures> => {
	const { code, output } = await exec(cwd, command);
	return code === 0 ? [] : [`\`${command.join(" ")}\` failed in ${cwd}:\n${output}`];
};

/** Runs the steps in order and stops at the first that fails. */
const chain = (...steps: Step[]): Promise<Failures> =>
	steps.reduce<Promise<Failures>>(async (done, step) => {
		const failures = await done;
		return failures.length > 0 ? failures : step();
	}, Promise.resolve([]));

const absent = (dir: string, names: readonly string[]): Failures =>
	names.filter((name) => existsSync(join(dir, "node_modules", name))).map((name) => `${dir} installed ${name}`);

// `astro check` skips node_modules, so the kit's shipped sources are copied into the site to be checked.
const copyKit = (dir: string, parts: readonly string[]): Promise<Failures> => {
	mkdirSync(join(dir, "kit-src"), { recursive: true });
	parts.forEach((part) => {
		cpSync(join(dir, "node_modules/@f0rbit/ui/src", part), join(dir, "kit-src", part), {
			recursive: true,
			filter: (source) => !/\.test\.tsx?$/.test(source),
		});
	});
	return Promise.resolve([]);
};

const rejectsMisspeltProp = async (dir: string): Promise<Failures> => {
	mkdirSync(join(dir, "src/components"), { recursive: true });
	cpSync(join(dir, "broken/misspelt.astro.txt"), join(dir, "src/components/misspelt.astro"));
	const { code, output } = await exec(dir, ["bun", "run", "check"]);
	if (code !== 0 && output.includes("entires")) return [];
	return [`astro check did not reject the misspelt prop \`entires\`:\n${output}`];
};

/** Built into its own directory, so that the site's `dist` is left for the browser checks. */
const rejectsMissingSlot = async (dir: string): Promise<Failures> => {
	const file = join(dir, "src/content/docs/landing.mdx");
	const source = await Bun.file(file).text();
	await Bun.write(file, source.replace(/<Section slot="why"[\s\S]*?<\/Section>/, ""));
	const { code, output } = await exec(dir, ["bun", "run", "build", "--outDir", "broken-dist"]);
	await Bun.write(file, source);
	if (code !== 0 && output.includes('missing required slot "why"')) return [];
	return [`the build did not reject a landing page without its \`why\` slot:\n${output}`];
};

const emits = async (file: string, text: string): Promise<Failures> => {
	const found = existsSync(file) && (await Bun.file(file).text()).includes(text);
	return found ? [] : [`${file} does not contain ${text}`];
};

/** `arrow()` returns an icon's name, so a block that prints it instead of drawing it shows the word. */
const noIconNames = async (file: string): Promise<Failures> => {
	const text = (await Bun.file(file).text()).replace(/<[^>]*>/g, " ");
	return /\barrow-(?:down|right|up-right)\b/.test(text) ? [`${file} shows an icon's name as text`] : [];
};

const install = (dir: string) => () => run(dir, "bun", "install");
const build = (dir: string) => () => run(dir, "bun", "run", "build");
/** `astro check` in the sites, `tsc` in the app. */
const typeCheck = (dir: string) => () => run(dir, "bun", "run", "check");

/** `types: false` when only a browser check was asked for. */
const verify: Record<Fixture, (dir: string, types: boolean) => Promise<Failures>> = {
	starlight: (dir, types) =>
		chain(
			install(dir),
			// Built before pulse-client is added: a site without analytics must not need it.
			build(dir),
			...(types
				? [
						() => copyKit(dir, ["starlight", "landing", "components/icon-paths.ts"]),
						// The copied analytics source needs the optional peer's types.
						() => run(dir, "bun", "add", "@f0rbit/pulse-client@^0.0.1"),
						typeCheck(dir),
						() => rejectsMisspeltProp(dir),
						() => rejectsMissingSlot(dir),
					]
				: []),
		),
	plain: (dir) =>
		chain(
			install(dir),
			() => Promise.resolve(absent(dir, ["@astrojs/starlight", "@astrojs/solid-js"])),
			build(dir),
			() => emits(join(dir, "dist/index.html"), `href="${BASE}about/"`),
			() => emits(join(dir, "dist/index.html"), "· full game</small>"),
			() => emits(join(dir, "dist/index.html"), 'data-icon="arrow-right"'),
			() => noIconNames(join(dir, "dist/index.html")),
			() => copyKit(dir, ["landing", "components/icon-paths.ts"]),
			typeCheck(dir),
		),
	app: (dir) =>
		chain(install(dir), () => Promise.resolve(absent(dir, ["astro", "@astrojs"])), typeCheck(dir), build(dir)),
};

const isCheck = (value: unknown): value is Check => typeof value === "function";

/** `missing` is a fixture page that answered 404, which ends the run. */
type Result = { failures: Failures; missing?: string };

const runCheck = async ({ name: engine, browser }: Launched, url: string, name: string): Promise<Result> => {
	const label = (failure: string) => `[${engine}] ${name}: ${failure}`;
	const loaded = (await import(join(CHECKS, `${name}.ts`))) as { default?: unknown };
	const check = loaded.default;
	if (!isCheck(check)) return { failures: [label("has no default export")] };
	const contexts: BrowserContext[] = [];
	const errors: string[] = [];
	const missing: string[] = [];
	const open: OpenPage = async (options) => {
		const context = await browser.newContext(options);
		contexts.push(context);
		const page = await context.newPage();
		page.on("pageerror", (error) => errors.push(`uncaught: ${error.message}`));
		page.on("console", (message) => {
			if (message.type() === "error") errors.push(`console: ${message.text()}`);
		});
		page.on("response", (response) => {
			if (response.status() !== 404 || !response.request().isNavigationRequest()) return;
			missing.push(response.url());
			// Fails everything still waiting on this page, instead of letting each wait time out.
			void browser.close();
		});
		return page;
	};
	const failures = await check(open, url, engine).then(
		(found) => found,
		(error: unknown) => [`crashed: ${String(error)}`],
	);
	await Promise.all(contexts.map((context) => context.close()));
	const gone = missing.at(0);
	if (gone === undefined) return { failures: [...failures, ...errors].map(label) };
	return { failures: [label(`${gone} returned 404; stopped`)], missing: gone };
};

const launch = (name: BrowserName): Promise<Launched | string> =>
	ENGINES[name].launch({ timeout: LAUNCH_TIMEOUT }).then(
		(browser) => ({ name, browser }),
		(error: unknown) =>
			`${name} did not launch within ${String(LAUNCH_TIMEOUT / 1000)}s. If it isn't installed, run ` +
			`\`bunx playwright install ${name}\`.\n${String(error)}`,
	);

/** A browser per check: WebKit stalls navigations once one instance has opened many pages. */
const freshly = async (engine: BrowserName, url: string, name: string): Promise<Result> => {
	const launched = await launch(engine);
	if (typeof launched === "string") return { failures: [launched] };
	const result = await runCheck(launched, url, name);
	await launched.browser.close();
	return result;
};

const runChecks = async (
	dist: string,
	engines: readonly BrowserName[],
	names: readonly string[],
): Promise<Failures> => {
	const server = serveDist(dist, BASE, { strict: true });
	const runs = engines.flatMap((engine) => names.map((name) => ({ engine, name })));
	// One at a time: the checks measure focus and timing, which parallel pages disturb.
	const result = await runs.reduce<Promise<Result>>(
		async (done, { engine, name }) => {
			const before = await done;
			if (before.missing !== undefined) return before;
			const next = await freshly(engine, server.url, name);
			return { failures: [...before.failures, ...next.failures], missing: next.missing };
		},
		Promise.resolve({ failures: [] }),
	);
	await server.stop();
	return result.failures;
};

const closeAll = (browsers: readonly Launched[]) => Promise.all(browsers.map(({ browser }) => browser.close()));

const valueOf = (args: readonly string[], name: string) => {
	const flag = args.indexOf(name);
	return flag === -1 ? undefined : (args.at(flag + 1) ?? "");
};

const isBrowserName = (name: string): name is BrowserName => Object.hasOwn(ENGINES, name);

const main = async (args: readonly string[]): Promise<number> => {
	const only = valueOf(args, "--only");
	const asked = valueOf(args, "--browser");
	if (asked !== undefined && !isBrowserName(asked)) {
		log(`unknown --browser "${asked}"; one of: ${Object.keys(ENGINES).join(", ")}`);
		return 1;
	}
	const checks = existsSync(CHECKS)
		? readdirSync(CHECKS)
				.filter((file) => file.endsWith(".ts"))
				.map((file) => file.slice(0, -".ts".length))
				.toSorted()
		: [];
	const fixtures = Object.keys(FIXTURES) as Fixture[];
	const fixture = fixtures.find((name) => name === only);
	const check = checks.find((name) => name === only);
	if (only !== undefined && !fixture && !check) {
		log(`unknown --only "${only}"; one of: ${[...fixtures, ...checks].join(", ")}`);
		return 1;
	}
	if (!existsSync(join(ROOT, "dist/starlight/index.js"))) {
		log("dist/ is missing: run `bun run build` first");
		return 1;
	}

	const wanted: Fixture[] = only === undefined ? fixtures : [fixture ?? "starlight"];
	const selected = only === undefined || fixture === "starlight" ? checks : check ? [check] : [];
	// Launched before the builds, so that a browser that can't run fails at once.
	const names = selected.length === 0 ? [] : asked === undefined ? DEFAULT_BROWSERS : [asked];
	const launched = await Promise.all(names.map(launch));
	const browsers = launched.filter((result) => typeof result !== "string");
	const unlaunched = launched.filter((result) => typeof result === "string");
	await closeAll(browsers);
	if (unlaunched.length > 0) {
		unlaunched.forEach(log);
		return 1;
	}
	// Resolved because macOS's temp directory is a symlink, which Vite would see as two paths.
	const temp = realpathSync(mkdtempSync(join(tmpdir(), "ui-kit-")));
	const dirOf = (name: Fixture) => join(temp, FIXTURES[name]);

	const packed = await run(ROOT, "npm", "pack", "--pack-destination", temp);
	const tarball = readdirSync(temp).find((file) => file.endsWith(".tgz"));
	const prepare = (name: Fixture) => {
		cpSync(join(HERE, FIXTURES[name]), dirOf(name), {
			recursive: true,
			filter: (source) => !/\/(?:node_modules|dist|\.astro)$/.test(source),
		});
		cpSync(join(temp, tarball ?? ""), join(dirOf(name), "ui.tgz"));
	};
	const built =
		packed.length > 0 || tarball === undefined
			? [...packed, "npm pack produced no tarball"]
			: (
					await Promise.all(
						wanted.map((name) => {
							prepare(name);
							return verify[name](dirOf(name), check === undefined);
						}),
					)
				).flat();
	// The checks need a finished Starlight build, so they are skipped when any fixture failed.
	const failures =
		built.length > 0 || !wanted.includes("starlight")
			? built
			: await runChecks(join(dirOf("starlight"), "dist"), names, selected);

	failures.forEach(log);
	if (args.includes("--keep")) log(`kept ${temp}`);
	else rmSync(temp, { recursive: true, force: true });
	const ran = failures === built && built.length > 0 ? 0 : selected.length;
	const engines = ran === 0 ? "" : ` in ${names.join(" and ")}`;
	log(`fixtures: ${wanted.join(", ")}; browser checks: ${String(ran)}${engines}; failures: ${String(failures.length)}`);
	return failures.length === 0 ? 0 : 1;
};

process.exitCode = await main(process.argv.slice(2));
