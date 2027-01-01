import { createSignal } from "solid-js";
import { Button, LogViewer } from "@f0rbit/ui";
import type { LogLine } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function LogViewerDemo() {
  // The line generator runs inside the component: demos keep no module-scope JSX.
  const messages = [
    "pipeline run started · anthropic-search@production",
    "grants.check anthropic:messages -> granted",
    "corpus upload 212 kB (dedup hit 3/5)",
    "stage staging: bake 0m, gate auto",
    "pulse /summary slow: 1840 ms",
    "stage prod-onebox: traffic 1%",
    "vault messages.create -> 529 overloaded (retry 1/3)",
  ];

  const lineOf = (n: number): LogLine => {
    const ms = 1112 + n * 137;
    const seconds = 1 + Math.floor(ms / 1000);
    return {
      id: `log-${String(n)}`,
      time: `12:04:${String(seconds).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`,
      level: n % 17 === 4 ? "error" : n % 11 === 4 ? "warn" : n % 3 === 1 ? "debug" : "info",
      text: messages.at(n % messages.length) ?? "",
    };
  };

  const [lines, setLines] = createSignal<LogLine[]>(Array.from({ length: 300 }, (_, i) => lineOf(i)));
  const append = () =>
    setLines((prev) => [...prev, ...Array.from({ length: 200 }, (_, i) => lineOf(prev.length + i))]);

  const [feed, setFeed] = createSignal<LogLine[]>(Array.from({ length: 40 }, (_, i) => lineOf(i)));
  const [picked, setPicked] = createSignal<string | null>(null);
  const [problems, setProblems] = createSignal(false);
  const shown = () => (problems() ? feed().filter((line) => line.level === "warn" || line.level === "error") : feed());

  return (
    <DemoContainer title="LogViewer">
      <div class="demo-section" id="log-viewer-demo">
        <h4>follow to bottom</h4>
        <p class="demo-hint">
          The viewer starts pinned to the newest line; scrolling up lets go and a "new lines" pill appears until you
          jump back.
        </p>
        <LogViewer lines={lines()} label="run log" height={240} rowHeight={20} />
        <div class="cluster" style={{ "margin-top": "var(--space-sm)" }}>
          <Button variant="secondary" size="sm" onClick={append}>
            append 200 lines
          </Button>
        </div>
      </div>

      <div class="demo-section" id="log-viewer-select-demo">
        <h4>selection</h4>
        <p class="demo-hint">
          Click a line, or Tab to the log and use the arrows, Home and End; Enter or Space selects. A selection stays
          while the filter hides its line.
        </p>
        <LogViewer
          lines={shown()}
          label="run log, selectable"
          height={200}
          selected={picked()}
          onSelectedChange={setPicked}
        />
        <p class="demo-hint">selected: {picked() ?? "none"}</p>
        <div class="cluster">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setFeed((prev) => [...prev, ...Array.from({ length: 20 }, (_, i) => lineOf(prev.length + i))])}
          >
            append 20 lines
          </Button>
          <Button variant="secondary" size="sm" pressed={problems()} onClick={() => setProblems(!problems())}>
            warnings and errors only
          </Button>
        </div>
      </div>

      <div class="demo-section">
        <h4>highlight</h4>
        <LogViewer
          lines={lines().slice(0, 40)}
          label="run log, highlighted"
          height={200}
          rowHeight={20}
          highlight="pulse"
        />
      </div>

      <div class="demo-section">
        <h4>empty</h4>
        <LogViewer lines={[]} label="empty run log" height={120} rowHeight={20} empty={<p>Waiting for the first line…</p>} />
      </div>
    </DemoContainer>
  );
}

export default LogViewerDemo;
