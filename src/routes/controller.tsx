import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertOctagon, BellRing, CheckCircle2, LockKeyhole, ShieldAlert } from "lucide-react";
import { performanceSnapshotQueryOptions, recentPerformanceEventsQueryOptions } from "@/lib/performance-queries";
import { PERFORMANCE_STATE_CONTENT, PROBLEM_PRESETS } from "@/lib/performance-shared";
import { reportControllerBlocker, selectControllerCue, submitVolumeRequest } from "@/lib/performance.functions";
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
  const { data: events } = useSuspenseQuery(recentPerformanceEventsQueryOptions);
  const { connectionStatus } = usePerformanceRealtime("controller");
  const { remainingSeconds } = useSynchronizedCountdown(snapshot, dataUpdatedAt);
  const report = useServerFn(reportControllerBlocker);
  const cueFn = useServerFn(selectControllerCue);
  const volumeRequestFn = useServerFn(submitVolumeRequest);
  const [completedRequest, setCompletedRequest] = useState<string | null>(null);
  const [locallyPendingRequest, setLocallyPendingRequest] = useState<string | null>(null);
  const latestAcknowledgement = events.find((event) => event.event_type.startsWith("VOLUME_REQUEST_ACKNOWLEDGED_"));
  useEffect(() => {
    if (!latestAcknowledgement) return;
    const request = latestAcknowledgement.event_type.replace("VOLUME_REQUEST_ACKNOWLEDGED_", "");
    setCompletedRequest(request);
    const timeout = window.setTimeout(() => setCompletedRequest(null), 1000);
    return () => window.clearTimeout(timeout);
  }, [latestAcknowledgement?.id]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["performance", "live"] });
  const cueMutation = useMutation({ mutationFn: cueFn, onSuccess: refresh });
  const reportMutation = useMutation({ mutationFn: report, onSuccess: refresh });
  const volumeMutation = useMutation({ mutationFn: volumeRequestFn, onSuccess: refresh, onError: () => setLocallyPendingRequest(null) });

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
            {snapshot.technical_problem_message ?? "TECHNICKÝ PROBLÉM, VYŽADUJE SA ASISTENCIA!"}
          </h1>
          <p className="mt-7 font-display text-4xl font-bold text-status-red sm:text-5xl">PRÍĎTE DISKRÉTNE.</p>
          {problem ? <p className="mt-8 text-sm font-semibold text-muted-foreground">Typ hlásenia: {problem.label}</p> : null}
        </div>
      </main>
    );
  }

  const isPending = reportMutation.isPending;
  const error = reportMutation.error;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <BrandHeader role="CONTROLLER" connectionStatus={connectionStatus} />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <StateOverview snapshot={snapshot} remainingSeconds={remainingSeconds} />

        <section className="mt-5 rounded-xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <LockKeyhole className="size-4" /> Stav vystúpenia:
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

        <section className="mt-5 rounded-xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <BellRing className="size-5 text-primary" />
            <h2 className="font-display text-2xl font-bold">Požiadavky na zvuk</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">Po stlačení sa Mixerovi odošle požiadavka. Hlasitosť fyzicky upraví na mixážnom pulte.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {([
              ["MIC_UP", "＋ Zvýšiť hlasitosť mikrofónu"],
              ["MIC_DOWN", "－ Znížiť hlasitosť mikrofónu"],
              ["MUSIC_UP", "＋ Zvýšiť hlasitosť hudby"],
              ["MUSIC_DOWN", "－ Znížiť hlasitosť hudby"],
            ] as const).map(([request, label]) => {
              const pendingRequest = events.find((event) => event.event_type === "VOLUME_REQUEST_" + request);
              const acknowledged = pendingRequest && events.some((event) => event.event_type === "VOLUME_REQUEST_ACKNOWLEDGED_" + request && event.message.includes("#" + pendingRequest.id));
              const waiting = completed ? false : locallyPendingRequest === request || Boolean(pendingRequest && !acknowledged);
              const completed = completedRequest === request;
              return (
                <button key={request} type="button" disabled={waiting || volumeMutation.isPending}
                  onClick={() => { setLocallyPendingRequest(request); volumeMutation.mutate({ data: { request } }); }}
                  className={`min-h-16 rounded-lg border px-4 py-3 text-left font-bold disabled:opacity-70 ${completed ? "border-status-green bg-status-green/15 text-status-green" : waiting ? "border-status-yellow bg-status-yellow/10 text-status-yellow" : "border-primary/40 bg-primary/10 text-foreground"}`}>
                  {completed ? "Mixer splnil požiadavku" : waiting ? "Čakám na úpravu…" : label}
                </button>
              );
            })}
          </div>
          {volumeMutation.isSuccess ? <p role="status" className="mt-3 rounded-lg border border-status-green/40 bg-status-green/10 p-3 text-sm font-semibold text-status-green">Požiadavka bola odoslaná Mixerovi.</p> : null}

          <div className="mt-3"><ActionError error={volumeMutation.error} /></div>
        </section>

        {snapshot.cue_list_enabled ? (
          <section className="mt-5 rounded-xl border border-border bg-card p-5 sm:p-6" aria-label="Cue list">
            <p className="text-xs font-bold tracking-[0.18em] text-muted-foreground">ČO IDE ĎALEJ</p>
            <h2 className="mt-2 break-words font-display text-3xl font-bold">{snapshot.active_cue ?? "Nie je zvolený žiadny bod"}</h2>
            {snapshot.cue_last_changed_by && snapshot.cue_last_changed_at ? (
              <div role="status" className={`mt-4 rounded-lg border p-4 ${snapshot.cue_conflict ? "border-status-yellow bg-status-yellow/15 text-status-yellow" : "border-border text-muted-foreground"}`}>
                <p>{snapshot.cue_last_changed_by === "CONTROLLER" ? "Controller" : "Mixer"} naposledy zmenil na: <strong>{snapshot.active_cue ?? "ŽIADNY BOD"}</strong></p>
                <time className="mt-1 block font-mono text-xs">{new Date(snapshot.cue_last_changed_at).toLocaleTimeString("sk-SK", { timeZone: "Europe/Bratislava" })}</time>
                {snapshot.cue_conflict ? <p className="mt-2 font-bold">Rýchle prepísanie voľby: {snapshot.cue_previous_value ?? "ŽIADNY BOD"} → {snapshot.active_cue ?? "ŽIADNY BOD"}</p> : null}
                
              </div>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              {snapshot.cue_list.map((item) => (
                <div key={item} className="flex max-w-full items-center gap-1">
                  <button type="button" aria-pressed={snapshot.active_cue === item} disabled={cueMutation.isPending || false} onClick={() => cueMutation.mutate({ data: { cue: item } })} className={`min-h-12 min-w-0 break-words rounded-lg border px-4 py-2 font-display text-xl font-bold disabled:opacity-50 ${snapshot.active_cue === item ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-secondary-foreground"}`}>{item}</button>
                  
                </div>
              ))}
            </div>
            
            <div className="mt-4"><ActionError error={cueMutation.error } /></div>
          </section>
        ) : null}


        <section className="mt-5 rounded-xl border border-status-yellow/35 bg-status-yellow/5 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <AlertOctagon className="mt-1 size-6 shrink-0 text-status-yellow" />
            <div>
              <h2 className="font-display text-3xl font-bold">Nie je možné začať?</h2>
              <p className="mt-1 text-sm text-muted-foreground">Diskrétne upozornite nejaký problém Mixrovi.</p>
            </div>
          </div>

          {snapshot.controller_blocker_active ? (
            <div className="mt-6 rounded-lg border border-status-yellow bg-status-yellow/10 p-5">
              <p className="flex items-center gap-2 font-bold text-status-yellow"><CheckCircle2 className="size-5" /> Mixer bol upozornený.</p>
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
