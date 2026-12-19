import { Circle } from "lucide-react";
import type { PerformanceSnapshot } from "@/lib/performance-shared";
import { PERFORMANCE_STATE_CONTENT } from "@/lib/performance-shared";

const STATE_STYLES = {
  red: "border-status-red/35 bg-status-red/10 text-status-red",
  yellow: "border-status-yellow/35 bg-status-yellow/10 text-status-yellow",
  green: "border-status-green/35 bg-status-green/10 text-status-green",
};

export function StateOverview({
  snapshot,
  remainingSeconds,
}: {
  snapshot: PerformanceSnapshot;
  remainingSeconds: number;
}) {
  const content = PERFORMANCE_STATE_CONTENT[snapshot.current_performance_state];

  return (
    <section className={`rounded-xl border p-5 sm:p-6 ${STATE_STYLES[content.color]}`} aria-live="polite">
      <div className="flex items-center gap-2 text-xs font-bold tracking-[0.18em]">
        <Circle className="size-3 fill-current" />
        AKTUÁLNY STAV
      </div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <h1 className="max-w-3xl font-display text-4xl font-bold leading-none tracking-wide sm:text-5xl">
          {content.label}
        </h1>
        {snapshot.countdown_active ? (
          <div className="flex items-baseline gap-2" aria-label={`Zostáva ${remainingSeconds} sekúnd`}>
            <span className="font-display text-7xl font-bold leading-none tabular-nums">{remainingSeconds}</span>
            <span className="text-sm font-bold">s</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
