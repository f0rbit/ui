/**
 * `bun scripts/check-docs-samples.ts`: type checks the `ts` and `tsx` blocks of the docs pages against
 * this repo's source. Exits 1 on any finding. Needs `docs/` installed, for the site's own dependencies.
 */
import { join, relative, resolve } from "node:path";
import { check_samples, type SampleFinding } from "../src/starlight/check-samples";

const root = resolve(import.meta.dirname, "..");

const paths = Object.fromEntries(
	Object.entries({
		"@f0rbit/ui": "src/index.tsx",
		"@f0rbit/ui/starlight": "src/starlight/index.ts",
		"@f0rbit/ui/starlight/api-table": "src/starlight/api-table.tsx",
		"@f0rbit/ui/starlight/check-samples": "src/starlight/check-samples.ts",
		"@f0rbit/ui/landing/href": "src/landing/href.ts",
		// Both installs have Starlight, and its types only match themselves: the kit's source has to
		// use the copy the pages resolve to.
		"@astrojs/starlight/types": "docs/node_modules/@astrojs/starlight/dist/types.d.ts",
	}).map(([name, source]) => [name, [join(root, source)]]),
);

const log = (line: string) => process.stdout.write(`${line}\n`);

const show = ({ file, line, message }: SampleFinding) => {
	log(`${relative(root, file)}:${String(line)} ${message}`);
};

const report = await check_samples({ docs: join(root, "docs/src/content/docs"), paths });

if (report.unparsed.length > 0) log("unparsed, so not type checked (not failures):");
report.unparsed.forEach(show);
if (report.findings.length > 0) log("findings:");
report.findings.forEach(show);

const counts = [
	["samples", report.samples],
	["checked", report.checked],
	["skipped", report.skipped],
	["unparsed", report.unparsed.length],
	["findings", report.findings.length],
] as const;
log(counts.map(([name, count]) => `${String(count)} ${name}`).join(", "));

process.exitCode = report.findings.length === 0 ? 0 : 1;
