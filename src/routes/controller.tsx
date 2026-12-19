import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertOctagon, BellRing, CheckCircle2, LockKeyhole, ShieldAlert } from "lucide-react";
import { performanceSnapshotQueryOptions } from "@/lib/performance-queries";
import { PERFORMANCE_STATE_CONTENT, PROBLEM_PRESETS } from "@/lib/performance-shared";
import { reportControllerBlocker, withdrawControllerBlocker } from "@/lib/performance.functions";
import { usePerformanceRealtime } from "@/hooks/use-performance-realtime";
import { useSynchronizedCountdown } from "@/hooks/use-synchronized-countdown";
import { BrandHeader } from "@/components/performance/brand-header";
import { StateOverview } from "@/components/performance/state-overview";
import { ActionError } from "@/components/performance/action-error";
import { PerformanceNotFound, PerformanceRouteError } from "@/components/performance/route-states";
import { performanceHead } from "@/lib/head";

export const Route = createFileRoute("/controller")({
  ssr: false,
  head: () =>
    performanceHead(
      "Controller — AKCIA",
      "Sledujte stav vystúpenia a diskrétne upozornite Mixer, keď nemôžete začať.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(performanceSnapshotQueryOptions),
  errorComponent: PerformanceRouteError,
  notFoundComponent: PerformanceNotFound,
  component: ControllerPage,
});

const STATE_DOTS = {
  red: "bg-status-red",
  yellow: "bg-status-yellow",
  green: "bg-status-green",
};

function ControllerPage() {
  const queryClient = useQueryClient();
  const { data: snapshot, dataUpdatedAt } = useSuspenseQuery(performanceSnapshotQueryOptions);
  const { connectionStatus } = usePerformanceRealtime("controller");
  const { remainingSeconds } = useSynchronizedCountdown(snapshot, dataUpdatedAt);
  const report = useServerFn(reportControllerBlocker);
  const withdraw = useServerFn(withdrawControllerBlocker);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["performance", "live"] });
  const reportMutation = useMutation({ mutationFn: report, onSuccess: refresh });
  const withdrawMutation = useMutation({ mutationFn: withdraw, onSuccess: refresh });

  if (snapshot.technical_problem_active) {
    const problem = snapshot.technical_problem_code ? PROBLEM_PRESETS[snapshot.technical_problem_code] : null;
    return (
      <main className="flex min-h-svh items-center justify-center bg-background p-5 text-foreground sm:p-10">
        <div className="w-full max-w-5xl rounded-2xl border-2 border-status-red bg-status-red/10 p-7 sm:p-12">
          <div className="flex items-center gap-3 text-status-red">
            <ShieldAlert className="size-9 shrink-0" />
            <span className="text-sm font-bold tracking-[0.2em]">DISKRÉTNA ASISTENCIA</span>
          </div>
          <h1 className="mt-8 font-display text-4xl font-bold leading-[1.02] text-foreground sm:text-6xl">
            {snapshot.technical_problem_message ?? "MIXER MÁ TECHNICKÝ PROBLÉM, VYŽADUJE SA ASISTENCIA!"}
          </h1>
          <p className="mt-7 font-display text-4xl font-bold text-status-red sm:text-5xl">PRÍĎTE DISKRÉTNE.</p>
          {problem ? <p className="mt-8 text-sm font-semibold text-muted-foreground">Typ hlásenia: {problem.label}</p> : null}
        </div>
      </main>
    );
  }

  const isPending = reportMutation.isPending || withdrawMutation.isPending;
  const error = reportMutation.error ?? withdrawMutation.error;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <BrandHeader role="CONTROLLER" connectionStatus={connectionStatus} />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <StateOverview snapshot={snapshot} remainingSeconds={remainingSeconds} />

        <section className="mt-5 rounded-xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <LockKeyhole className="size-4" /> Stav vystúpenia prepína iba Mixer
          </div>
          <div className="mt-5 grid gap-2 sm:grid-cols-3">
            {Object.entries(PERFORMANCE_STATE_CONTENT).map(([state, content]) => {
              const active = snapshot.current_performance_state === state;
              return (
                <div key={state} className={`rounded-lg border px-4 py-3 text-sm font-bold ${active ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground"}`}>
                  <span className={`mr-2 inline-block size-2 rounded-full ${STATE_DOTS[content.color]}`} />
                  {content.shortLabel}
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-5 rounded-xl border border-status-yellow/35 bg-status-yellow/5 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <AlertOctagon className="mt-1 size-6 shrink-0 text-status-yellow" />
            <div>
              <h2 className="font-display text-3xl font-bold">Nie je možné začať?</h2>
              <p className="mt-1 text-sm text-muted-foreground">Diskrétne upozornite Mixer. Herci sa toto hlásenie nezobrazí.</p>
            </div>
          </div>

          {snapshot.controller_blocker_active ? (
            <div className="mt-6 rounded-lg border border-status-yellow bg-status-yellow/10 p-5">
              <p className="flex items-center gap-2 font-bold text-status-yellow"><CheckCircle2 className="size-5" /> Mixer bol upozornený.</p>
              <button
                type="button"
                disabled={isPending}
                onClick={() => withdrawMutation.mutate({})}
                className="mt-4 min-h-12 rounded-lg border border-border bg-card px-5 font-bold text-foreground disabled:opacity-50"
              >
                {withdrawMutation.isPending ? "Ruším…" : "Zrušiť upozornenie"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isPending}
              onClick={() => reportMutation.mutate({})}
              className="mt-6 flex min-h-24 w-full items-center justify-center gap-3 rounded-xl bg-status-yellow px-5 py-5 text-center font-display text-3xl font-bold uppercase leading-none text-status-yellow-foreground transition-opacity hover:opacity-90 disabled:opacity-50 sm:text-4xl"
            >
              <BellRing className="size-8 shrink-0" />
              {reportMutation.isPending ? "Odosielam…" : "Nemožeme začať niečo sa deje"}
            </button>
          )}
          <div className="mt-4"><ActionError error={error} /></div>
        </section>
      </main>
    </div>
  );
}
