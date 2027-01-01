import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import { resolveConfig, virtualModules, type DocsKitConfig } from "./config";

const root = resolve(import.meta.dirname, "../..");
const config: DocsKitConfig = { name: "ui", mark: "docs/public/llms.txt", package: "package.json", links: [] };

describe("resolveConfig", () => {
	test("replaces both paths with their contents", async () => {
		const resolved = await resolveConfig(config, root);
		const manifest: unknown = await Bun.file(resolve(root, "package.json")).json();
		expect(manifest).toHaveProperty("version", resolved.ok ? resolved.value.version : resolved.error);
	});

	test("takes the licence from the package, when it has one", async () => {
		const licensed = await resolveConfig(config, root);
		const bare = await resolveConfig({ ...config, package: "test/kit/plain-site/package.json" }, root);
		expect(licensed.ok && licensed.value.license).toBe("MIT");
		expect(bare.ok && bare.value.license === undefined).toBe(true);
	});

	test("names every file it cannot read", async () => {
		const resolved = await resolveConfig({ ...config, mark: "no.svg", package: "no.json" }, root);
		expect(resolved).toEqual({
			ok: false,
			error: `docsKit: cannot read ${resolve(root, "no.svg")}\ndocsKit: cannot read ${resolve(root, "no.json")}`,
		});
	});

	test.each(["tsconfig.json", "README.md"])("rejects %s, which has no version", async (path) => {
		const resolved = await resolveConfig({ ...config, package: path }, root);
		expect(resolved).toEqual({ ok: false, error: `docsKit: no "version" in ${resolve(root, path)}` });
	});
});

describe("virtualModules", () => {
	test("serves only its own ids", () => {
		const plugin = virtualModules({ sidebar: [{ label: "A" }] });
		const id = plugin.resolveId("virtual:f0rbit-docs/sidebar") ?? "";
		expect(plugin.load(id)).toBe('export default [{"label":"A"}];');
		expect(plugin.resolveId("virtual:f0rbit-docs/other")).toBeUndefined();
		expect(plugin.load("virtual:f0rbit-docs/sidebar")).toBeUndefined();
	});
});
