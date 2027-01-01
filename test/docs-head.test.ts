import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const docs = join(import.meta.dir, "..", "docs");

describe("the docs site's head", () => {
	test("every image it names under the base path is a file in docs/public", () => {
		const config = readFileSync(join(docs, "astro.config.mjs"), "utf8");
		const named = [...config.matchAll(/"\/ui\/([^"]+\.(?:png|jpe?g|webp|gif|svg))"/g)].map((match) => match[1]);
		expect(named.filter((file) => !existsSync(join(docs, "public", file)))).toEqual([]);
	});
});
