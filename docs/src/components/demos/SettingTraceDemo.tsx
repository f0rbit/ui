import { SettingTrace, type SettingLayers } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

/** The plan demo's fixture: default 1, org 2, team 3, project inherits, so team is the source. */
const approvals: SettingLayers<number> = [
  { kind: "set", scope: "default", name: "Built-in", value: 1, setBy: "system" },
  { kind: "set", scope: "org", name: "Halden", value: 2, setBy: "dana" },
  { kind: "set", scope: "team", name: "Platform", value: 3, setBy: "priya" },
  { kind: "inherit", scope: "project", name: "billing-api" },
];

/** The project sets its own value, so the LAST layer is the source and nothing inherits. */
const timeout: SettingLayers<number> = [
  { kind: "set", scope: "default", name: "Built-in", value: 30, setBy: "system" },
  { kind: "inherit", scope: "org", name: "Halden" },
  { kind: "set", scope: "project", name: "billing-api", value: 120, setBy: "sam" },
];

export function SettingTraceDemo() {
  return (
    <DemoContainer title="SettingTrace">
      <div class="demo-section" id="setting-trace-demo">
        <h4>Why is this value 3?</h4>
        <p class="demo-hint">
          Only the source row is tinted. Overridden values are struck through; the Status words carry the meaning.
        </p>
        <SettingTrace
          label="Required approvals · production deploys"
          settingKey="deploy.approvals.required"
          layers={approvals}
        />
      </div>

      <div class="demo-section" id="setting-trace-narrow-demo">
        <h4>A narrow container hides Set by</h4>
        <p class="demo-hint">
          This one sits in a 22rem box (under the 470px query), so the Set by column and the footer's "from" cell drop
          out. Status stays.
        </p>
        <div style={{ "max-width": "22rem" }}>
          <SettingTrace
            label="Request timeout"
            settingKey="http.timeout.seconds"
            layers={timeout}
            format={(seconds) => `${String(seconds)}s`}
          />
        </div>
      </div>
    </DemoContainer>
  );
}

export default SettingTraceDemo;
