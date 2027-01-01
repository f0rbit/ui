import { type IconName, iconPaths } from "../src/components/icon-paths";

const isIcon = (name: string): name is IconName => Object.hasOwn(iconPaths, name);

const mask = (name: IconName): string => {
	const svg = [
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000"',
		` stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name]}</svg>`,
	].join("");
	return `--docs-icon-${name}: url("data:image/svg+xml,${encodeURIComponent(svg)}");`;
};

/** The custom properties for every `var(--docs-icon-<name>)` a stylesheet uses, so that CSS masks
 * draw from the same paths as the components. An unknown name fails the build. */
export const iconMasks = (css: string): string => {
	const names = [
		...new Set([...css.matchAll(/var\(--docs-icon-([a-z\d-]+)\)/g)].map((found) => found.slice(1).join(""))),
	];
	const masks = names.filter(isIcon).map(mask);
	const unknown = names.filter((name) => !isIcon(name));
	const failed = unknown.map((name) => `--docs-icon-${name}: unknown-icon;`);
	return `@layer components {\n\t:root {\n\t\t${[...masks, ...failed].join("\n\t\t")}\n\t}\n}\n`;
};
