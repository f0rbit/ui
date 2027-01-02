import { afterEach, describe, expect, test } from "bun:test";
import { anchorOf } from "./api-anchor";

const page = [
	'<h1 id="_top">API</h1>',
	'<h2 id="root">Root</h2><div data-api-group="kit"></div>',
	'<span id="-kit-light"></span><span id="old-light"></span>',
	'<div><h2 id="light">Light</h2></div><div data-api-group="kit/light"></div>',
	'<h2 id="tiles"><span id="old tiles"></span>Tiles</h2>',
	'<span id="footnote"></span>',
].join("");

const found = (hash: string) => {
	const anchor = anchorOf(hash);
	return anchor && [anchor.target.id, anchor.heading.id];
};

describe("anchorOf", () => {
	afterEach(() => {
		document.body.innerHTML = "";
	});

	test("a heading's own id is that heading", () => {
		document.body.innerHTML = page;
		expect(found("#light")).toEqual(["light", "light"]);
	});

	test("an anchor above a heading belongs to it, and one inside a heading to that one", () => {
		document.body.innerHTML = page;
		expect(found("#-kit-light")).toEqual(["-kit-light", "light"]);
		expect(found("#old-light")).toEqual(["old-light", "light"]);
		expect(found("#old%20tiles")).toEqual(["old tiles", "tiles"]);
	});

	test("nothing for a hash that matches no id, the page title, or an anchor below every heading", () => {
		document.body.innerHTML = page;
		expect([found("#missing"), found(""), found("#_top"), found("#footnote")]).toEqual([
			undefined,
			undefined,
			undefined,
			undefined,
		]);
	});
});
