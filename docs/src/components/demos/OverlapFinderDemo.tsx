import { createSignal } from "solid-js";
import { Button, OverlapFinder, formatClock } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";
import { haldenDuration, haldenLanes, haldenRange, haldenSlots, quietLanes } from "./overlap-fixture";

export function OverlapFinderDemo() {
  const [slot, setSlot] = createSignal(0);
  const proposal = () => haldenSlots[slot()];

  return (
    <DemoContainer title="OverlapFinder">
      <div class="demo-section" id="overlap-finder-demo">
        <h4>3 required, 1 optional</h4>
        <p class="demo-hint">
          Display only: the proposal is controlled, and "Other slots" just hands the component the next candidate. Noah
          is optional, so his night never narrows the band.
        </p>
        <OverlapFinder
          label="Billing API access review"
          description="45 min · Tue 12 Jan 2027 · 3 required, 1 optional"
          lanes={haldenLanes}
          range={haldenRange}
          duration={haldenDuration}
          proposal={proposal()}
          actions={
            <>
              <Button
                id="overlap-finder-other"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSlot((current) => (current + 1) % haldenSlots.length);
                }}
              >
                Other slots
              </Button>
              <Button variant="primary" size="sm">
                Propose {formatClock(proposal()[0])} UTC
              </Button>
            </>
          }
        />
      </div>

      <div class="demo-section" id="overlap-finder-none-demo">
        <h4>no shared time</h4>
        <p class="demo-hint">
          Priya works 08:00–12:00 UTC and Mateo 13:30–22:30 UTC. No band, no proposal, and a warning badge instead.
        </p>
        <OverlapFinder
          label="Billing API access review"
          description="45 min · Tue 12 Jan 2027 · 2 required, 1 optional"
          lanes={quietLanes}
          range={haldenRange}
          duration={haldenDuration}
        />
      </div>
    </DemoContainer>
  );
}

export default OverlapFinderDemo;
