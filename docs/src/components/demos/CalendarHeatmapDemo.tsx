import { onSettled } from "solid-js";
import { CalendarHeatmap } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const DAY = 86_400_000;
/** The plan demo's fixed "today" (2026-12-17): demos never read the real clock. */
const TODAY = Date.UTC(2026, 11, 17);

/** The plan demo's deterministic run generator — the same numbers, so the shots match the drawn look. */
const valueOn = (t: number): number => {
  const n = Math.floor(t / DAY);
  const r = ((n * 9301 + 49297) % 233280) / 233280;
  const r2 = ((n * 4253 + 7) % 1009) / 1009;
  const weekday = new Date(t).getUTCDay();
  if (r < 0.18) return 0;
  return Math.floor(r * r2 * (weekday === 0 || weekday === 6 ? 8 : 26));
};

const valuesInRange = (start: string, end: string): Record<string, number> => {
  const values: Record<string, number> = {};
  for (let t = Date.parse(`${start}T00:00:00Z`); t <= Date.parse(`${end}T00:00:00Z`); t += DAY) {
    const iso = new Date(t).toISOString().slice(0, 10);
    values[iso] = valueOn(t);
  }
  return values;
};

const recentValues = valuesInRange("2026-08-01", "2026-12-17");
const yearValues = valuesInRange("2026-01-01", "2026-12-17");

export function CalendarHeatmapDemo() {
  onSettled(() => {
    // The plan demo opens the year scrolled to today.
    const scroller = document.querySelector<HTMLElement>("#calendar-heatmap-year-demo .calendar-heatmap-scroll");
    if (scroller) scroller.scrollLeft = scroller.scrollWidth;
  });

  return (
    <DemoContainer title="CalendarHeatmap">
      <div class="demo-section" id="calendar-heatmap-demo">
        <h4>20 weeks · weeks start Monday</h4>
        <p class="demo-hint">
          Focus or hover a day — the readout line under the grid replaces 365 tooltips. Levels are floor-method
          quantiles of the non-zero days.
        </p>
        <CalendarHeatmap label="runs" start="2026-08-01" end="2026-12-17" values={recentValues} />
      </div>

      <div class="demo-section" id="calendar-heatmap-year-demo">
        <h4>a full year at phone width</h4>
        <p class="demo-hint">
          A year is wider than its container: it scrolls horizontally inside the component, opened scrolled to today.
        </p>
        <CalendarHeatmap label="runs" start="2026-01-01" end="2026-12-17" values={yearValues} />
      </div>
    </DemoContainer>
  );
}

export default CalendarHeatmapDemo;
