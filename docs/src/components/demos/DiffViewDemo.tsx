import { DiffView } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const rolloutPatch = [
	"@@ -1,13 +1,13 @@",
	'  package: "anthropic-search",',
	"  rollout: extendRollout(defaultGradual, {",
	"    stages: [",
	'      { name: "staging", traffic: 0, bake: "0m" },',
	'      { name: "canary", traffic: 2, bake: "15m" },',
	'      { name: "wave1", traffic: 10, bake: "1h" },',
	'      { name: "wave2", traffic: 50, bake: "2h" },',
	'      { name: "full", traffic: 100, bake: "0m" },',
	"    ],",
	'    versionAffinity: "session",',
	'-    bake: "30m",',
	'+    bake: "1h",',
	'    notify: ["#deploys"],',
	"  }),",
].join("\n");

const splitBefore = [
	'upload = defineTemplate({',
	'  package: "corpus.upload",',
	'  gates: { "staging->onebox": { type: "manual", afterBake: true, bake: "30m" } },',
	'  stages: [{ name: "onebox", traffic: 1, bake: "30m" }, { name: "wave1", traffic: 10, bake: "1h" }],',
	'  versionAffinity: "session",',
	"})",
].join("\n");

const splitAfter = [
	'upload = defineTemplate({',
	'  package: "corpus.upload",',
	'  gates: { "staging->onebox": { type: "manual", afterBake: true, bake: "1h" } },',
	'  stages: [{ name: "onebox", traffic: 1, bake: "1h" }, { name: "wave1", traffic: 10, bake: "1h" }],',
	'  versionAffinity: "session",',
	"})",
].join("\n");

const beforeAfterBefore = [
	"pipeline = extendRollout(defaultGradual, {",
	'  stages: [{ name: "onebox", traffic: 1, bake: "30m" }],',
	'  versionAffinity: "session",',
	"})",
].join("\n");

const beforeAfterAfter = [
	"pipeline = extendRollout(defaultGradual, {",
	'  gates: { "onebox->wave1": { type: "analysis", template: "default" } },',
	'  stages: [{ name: "onebox", traffic: 1, bake: "1h" }],',
	'  versionAffinity: "session",',
	"})",
].join("\n");

export function DiffViewDemo() {
	return (
		<DemoContainer title="DiffView">
			<div class="demo-section" id="diff-view-demo">
				<h4>from a patch</h4>
				<p class="demo-hint">
					Unified by default with the tone washes; the unchanged stages list is collapsed behind the Show-N button.
				</p>
				<DiffView patch={rolloutPatch} label="pipeline.ts diff" fileName="pipeline.ts" />
			</div>

			<div class="demo-section">
				<h4>before/after</h4>
				<p class="demo-hint">Give it two strings and the built-in Myers line diff does the rest.</p>
				<DiffView before={beforeAfterBefore} after={beforeAfterAfter} label="pipeline diff" />
			</div>

			<div class="demo-section" id="diff-view-split-demo">
				<h4>split</h4>
				<p class="demo-hint">
					Split pairs each removed line with its replacement; wide lines scroll horizontally inside the component.
				</p>
				<DiffView before={splitBefore} after={splitAfter} label="upload diff" mode="split" />
			</div>

			<div class="demo-section" id="diff-view-unnumbered-demo">
				<h4>without line numbers</h4>
				<p class="demo-hint">For a few values where positions mean nothing, such as two references.</p>
				<DiffView patch={rolloutPatch} label="pipeline.ts diff without numbers" lineNumbers={false} />
				<DiffView before={splitBefore} after={splitAfter} label="upload diff without numbers" mode="split" lineNumbers={false} />
			</div>
		</DemoContainer>
	);
}

export default DiffViewDemo;
