import { createSignal } from "solid-js";
import { IconArrowLeft, IconArrowRight, JsonTree } from "@f0rbit/ui";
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

  const snapshot: JsonValue = {
    content_hash: "9f2c1b7ae4d05c3386a1f0b92d7e4c15a8b36f0d2e9c47b1a5d8f36c0b2e71a4",
    artifact_url:
      "https://devpad-pipelines.dev-818.workers.dev/artifacts/anthropic-search/vs_01JF8Q2W0R7Y3K9M4N6P8T2X5Z/worker.js",
    a_rather_long_key_that_also_has_to_wrap_on_a_phone: "promoted_from",
  };

  return (
    <DemoContainer title="JsonTree">
      <div class="demo-section" id="json-tree-demo" data-clipboard={lastCopy()}>
        <h4>pipeline run payload</h4>
        <p class="demo-hint">
          The root starts expanded and its children collapsed. Containers show a faint devtools-style preview; arrow
          keys expand (<kbd><IconArrowRight size="1em" label="Right arrow" /></kbd>) and collapse (<kbd><IconArrowLeft size="1em" label="Left arrow" /></kbd>). On a focused row, <kbd>c</kbd> copies the value and{" "}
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

      <div class="demo-section" id="json-tree-wrap-demo">
        <h4>long values wrap</h4>
        <p class="demo-hint">With wrap, hashes and URLs break onto further lines and stay readable.</p>
        <JsonTree value={snapshot} label="snapshot" rootName="snapshot" wrap />
      </div>
    </DemoContainer>
  );
}

export default JsonTreeDemo;
