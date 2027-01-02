/** `bun scripts/check-docs-glyphs.ts`, after `docs:build`: no built page may show a glyph an icon should draw. */
import { resolve } from "node:path";
import { check_glyphs } from "../src/starlight/check-glyphs";

const report = await check_glyphs({ dir: resolve(import.meta.dirname, "../docs/dist") });

const lines = report.findings.map((found) => `${found.file}:${String(found.line)} ${found.glyph}  ${found.text}`);
const summary = `glyphs: ${String(report.files)} built pages, ${String(lines.length)} findings`;
process.stdout.write(`${[...lines, summary].join("\n")}\n`);
process.exitCode = lines.length === 0 ? 0 : 1;
