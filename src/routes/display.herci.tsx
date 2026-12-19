import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { performanceSnapshotQueryOptions } from "@/lib/performance-queries";
import { getDisplayPresentation } from "@/lib/performance-shared";
import { usePerformanceRealtime } from "@/hooks/use-performance-realtime";
import { useSynchronizedCountdown } from "@/hooks/use-synchronized-countdown";
import { performanceHead } from "@/lib/head";
import { PerformanceNotFound, PerformanceRouteError } from "@/components/performance/route-states";

export const Route = createFileRoute("/display/herci")({
  ssr: false,
  head: () =>
    performanceHead(
      "Herci — Live Display | AKCIA",
      "Celoplošný synchronizovaný stav vystúpenia pre hercov.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(performanceSnapshotQueryOptions),
  errorComponent: PerformanceRouteError,
  notFoundComponent: PerformanceNotFound,
  component: ActorDisplayPage,
});

const DISPLAY_COLORS = {
  red: "bg-status-red text-status-red-foreground",
  yellow: "bg-status-yellow text-status-yellow-foreground",
  "yellow-dark": "bg-status-yellow-dark text-status-yellow-foreground",
  green: "bg-status-green text-status-green-foreground",
};

function ActorDisplayPage() {
  const { data: snapshot, dataUpdatedAt } = useSuspenseQuery(performanceSnapshotQueryOptions);
  usePerformanceRealtime("display");
  const { remainingSeconds, synchronizedNow } = useSynchronizedCountdown(snapshot, dataUpdatedAt);
  const useDarkYellow = Math.floor(synchronizedNow / 500) % 2 === 1;
  const presentation = getDisplayPresentation(snapshot, remainingSeconds, useDarkYellow);

  return (
    <main className={`flex min-h-svh items-center justify-center overflow-hidden p-6 text-center transition-colors duration-150 ${DISPLAY_COLORS[presentation.color]}`}>
      <div className="w-full">
        {snapshot.countdown_active && !snapshot.technical_problem_active ? (
          <>
            <p className="font-display text-[clamp(2rem,6vw,6rem)] font-bold leading-none tracking-wide">{presentation.text}</p>
            <p className="mt-4 font-display text-[clamp(11rem,38vw,34rem)] font-bold leading-[0.8] tabular-nums" aria-label={`Zostáva ${remainingSeconds} sekúnd`}>
              {remainingSeconds}
            </p>
          </>
        ) : (
          <h1 className="mx-auto max-w-7xl font-display text-[clamp(3.4rem,10vw,10rem)] font-bold leading-[0.9] tracking-tight">
            {presentation.text}
          </h1>
        )}
      </div>
    </main>
  );
}
