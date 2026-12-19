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
  red: "bg-status-red",
  yellow: "bg-status-yellow",
  black: "bg-black",
  green: "bg-status-green",
};

function ActorDisplayPage() {
  const { data: snapshot, dataUpdatedAt } = useSuspenseQuery(performanceSnapshotQueryOptions);
  usePerformanceRealtime("display");
  const { remainingSeconds, countdownEnded, synchronizedNow } = useSynchronizedCountdown(
    snapshot,
    dataUpdatedAt,
  );
  const blackPhase = Math.floor(synchronizedNow / 500) % 2 === 1;
  const presentation = getDisplayPresentation(snapshot, remainingSeconds, blackPhase, countdownEnded);

  // Actors see ONLY a colour - no text, labels or numbers.
  return <main className={`min-h-svh w-full overflow-hidden ${DISPLAY_COLORS[presentation.color]}`} />;
}
