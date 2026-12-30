/**
 * `@f0rbit/ui/starlight/check-samples`. May break in minor releases until Starlight reaches 1.0.
 */

export type SampleOptions = {
	/** Directory holding the site's MDX. */
	docs: string;
	/** TypeScript `paths` mapping the package's specifiers to the site's source. */
	paths: Record<string, string[]>;
};

export type SampleFinding = { file: string; line: number; message: string };

// NOT IMPLEMENTED: no sample is read or type checked. It returns one finding, so a site script
// that calls it fails instead of passing everything.
const checkSamples = ({ docs }: SampleOptions): Promise<readonly SampleFinding[]> =>
	Promise.resolve([{ file: docs, line: 0, message: "check_samples is not implemented yet: nothing was checked" }]);

export { checkSamples as check_samples };
