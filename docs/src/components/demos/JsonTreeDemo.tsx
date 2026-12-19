import { createSignal } from "solid-js";
import { JsonTree } from "@f0rbit/ui";
import type { JsonValue } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function JsonTreeDemo() {
  // Built inside the component: demos keep no module-scope JSX or payloads that feed it.
  // The clipboard writer is injected and records the last write on the section, so tests
  // (and the docs-shots keyboard-copy check) can assert what was copied deterministically.
  const [lastCopy, setLastCopy] = createSignal<string>();
  const clipboard = (text: string) => {
    setLastCopy(text);
    return Promise.resolve();
  };
  const stages: JsonValue[] = [
    { name: "staging", traffic: 0, bake: "0m" },
    { name: "onebox", traffic: 1, bake: "30m" },
    { name: "wave1", traffic: 10, bake: "1h" },
    { name: "full", traffic: 100, bake: "0m" },
  ];

  const run: JsonValue = {
    id: "r_9f2c",
    package: "anthropic-search",
    stages,
    attempt: 2,
    duration_ms: 4213,
    cached: false,
    error: null,
  };

  const deploy: JsonValue = {
    version_set_id: "vs_01JF8Q2W0R7Y3K9M4N6P8T2X5Z",
    artifact_url:
      "https://devpad-pipelines.dev-818.workers.dev/artifacts/anthropic-search/vs_01JF8Q2W0R7Y3K9M4N6P8T2X5Z/worker.js",
    stages,
    grants: {
      production: ["anthropic:messages", "internal:pulse:emit"],
      staging: ["internal:pulse:emit"],
    },
  };

  return (
    <DemoContainer title="JsonTree">
      <div class="demo-section" id="json-tree-demo" data-clipboard={lastCopy()}>
        <h4>pipeline run payload</h4>
        <p class="demo-hint">
          The root starts expanded and its children collapsed. Containers show a faint devtools-style preview; arrow
          keys expand (<kbd>→</kbd>) and collapse (<kbd>←</kbd>). On a focused row, <kbd>c</kbd> copies the value and{" "}
          <kbd>Shift</kbd>+<kbd>C</kbd> copies the path.
        </p>
        <JsonTree value={run} label="run" clipboard={clipboard} />
      </div>

      <div class="demo-section">
        <h4>two levels expanded</h4>
        <JsonTree value={run} label="run" defaultExpandDepth={2} />
      </div>

      <div class="demo-section" id="json-tree-narrow-demo">
        <h4>long values truncate</h4>
        <p class="demo-hint">Long keys and values ellipsize inside the row — the page never scrolls sideways.</p>
        <JsonTree value={deploy} label="deploy" rootName="deploy" />
      </div>
    </DemoContainer>
  );
}

export default JsonTreeDemo;
