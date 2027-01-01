import { createSignal } from "solid-js";
import { Button, Waterfall } from "@f0rbit/ui";
import type { WaterfallSpan } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function WaterfallDemo() {
  // Built inside the component: demos keep no module-scope JSX or shared nodes.
  const spans = (): WaterfallSpan[] => [
    {
      id: "root",
      label: "POST /runs",
      start: 0,
      duration: 920,
      children: [
        { id: "grants", label: "grants.check", start: 12, duration: 64 },
        {
          id: "corpus",
          label: "corpus.upload",
          start: 80,
          duration: 310,
          children: [
            { id: "r2", label: "r2.put", start: 96, duration: 140 },
            { id: "d1", label: "d1.insert", start: 240, duration: 136 },
          ],
        },
        { id: "vault", label: "vault.messages", start: 400, duration: 470, tone: "error" },
        { id: "pulse", label: "pulse.emit", start: 880, duration: 30 },
      ],
    },
  ];

  const manySpans = (): WaterfallSpan[] =>
    Array.from({ length: 60 }, (_, i) => ({
      id: `job-${String(i)}`,
      label: `job ${String(i)}`,
      start: (i * 37) % 800,
      duration: 40 + ((i * 53) % 300),
      tone: i % 13 === 5 ? ("error" as const) : undefined,
    }));

  const [zoomed, setZoomed] = createSignal(false);
  const [selected, setSelected] = createSignal<string | null>("vault");
  const [step, setStep] = createSignal<string | null>(null);

  return (
    <DemoContainer title="Waterfall">
      <div class="demo-section" id="waterfall-demo">
        <h4>trace</h4>
        <p class="demo-hint">
          Arrow keys walk the rows; Right expands, then steps into the cells. The bar lane is the last cell.
        </p>
        <Waterfall
          spans={spans()}
          label="run trace"
          range={[0, 1200]}
          selected={selected()}
          onSelectedChange={setSelected}
          marks={[{ time: 500, label: "p95" }]}
        />
        <p class="demo-hint" id="waterfall-selected">
          selected: {selected() ?? "none"}
        </p>
      </div>

      <div class="demo-section" id="waterfall-follow-demo">
        <h4>selection follows focus</h4>
        <p class="demo-hint">Arrows, Home and End select as they move. The label column is headed "Step".</p>
        <Waterfall
          spans={spans()}
          label="run steps"
          labelHeader="Step"
          range={[0, 1200]}
          selectionFollowsFocus
          selected={step()}
          onSelectedChange={setStep}
        />
        <p class="demo-hint">step: {step() ?? "none"}</p>
      </div>

      <div class="demo-section" id="waterfall-zoom-demo">
        <h4>zoomed range</h4>
        <div class="cluster" style={{ "margin-bottom": "var(--space-sm)" }}>
          <Button
            variant="secondary"
            size="sm"
            pressed={zoomed()}
            onClick={() => {
              setZoomed(!zoomed());
            }}
          >
            zoom 380–900 ms
          </Button>
        </div>
        <Waterfall spans={spans()} label="run trace, zoomable" range={zoomed() ? [380, 900] : [0, 1200]} />
      </div>

      <div class="demo-section" id="waterfall-columns-demo">
        <h4>columns</h4>
        <Waterfall
          spans={spans()}
          label="run trace with columns"
          range={[0, 1200]}
          defaultExpanded={["root"]}
          columns={[{ key: "tone", header: "status", render: (span) => <span>{span.tone === "error" ? "failed" : "ok"}</span> }]}
        />
      </div>

      <div class="demo-section" id="waterfall-virtual-demo">
        <h4>virtual</h4>
        <Waterfall spans={manySpans()} label="job timeline" virtual={{ height: 200, rowHeight: 26 }} />
      </div>

      <div class="demo-section">
        <h4>empty</h4>
        <Waterfall spans={[]} label="empty trace" />
      </div>
    </DemoContainer>
  );
}

export default WaterfallDemo;
