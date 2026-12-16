/**
 * U5 feedback hydration cases — copied verbatim from test/hydration-cases.tsx,
 * adapting only imports and JSX types. Only Banner takes JSX slots in this unit.
 */
import type { JSX } from "@solidjs/web";
import { Button } from "../../../src/components/button";
import { Banner } from "./entry";

export const cases: Record<string, () => JSX.Element> = {
	Banner: () => (
		<Banner
			tone="warning"
			title={<strong>CI never reported back</strong>}
			actions={
				<Button variant="primary" size="sm">
					retry
				</Button>
			}
		>
			<span>Check the workflow run.</span>
		</Banner>
	),
	"Banner (no slots)": () => <Banner tone="info" />,
};

export const checks: Partial<Record<string, (root: Element, phase: "server" | "hydrated") => string[]>> = {};
