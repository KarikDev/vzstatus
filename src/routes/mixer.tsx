import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  BellRing,
  Check,
  History,
  Monitor,
  Play,
  RotateCcw,
  ShieldAlert,
  Square,
  Undo2,
} from "lucide-react";
import {
  performanceSnapshotQueryOptions,
  recentPerformanceEventsQueryOptions,
} from "@/lib/performance-queries";
import {
  PERFORMANCE_STATE_CONTENT,
  PROBLEM_PRESETS,
  type PerformanceState,
  type ProblemCode,
} from "@/lib/performance-shared";
import {
  acknowledgeControllerBlocker,
  backtrackMixer,
  cancelCountdown,
  raiseTechnicalProblem,
  resolveTechnicalProblem,
  setMixerState,
  startMixerCountdown,
  startDisplayTest,
} from "@/lib/performance.functions";
import { usePerformanceRealtime } from "@/hooks/use-performance-realtime";
import { useSynchronizedCountdown } from "@/hooks/use-synchronized-countdown";
import { BrandHeader } from "@/components/performance/brand-header";
import { StateOverview } from "@/components/performance/state-overview";
import { ActionError } from "@/components/performance/action-error";
import { PerformanceNotFound, PerformanceRouteError } from "@/components/performance/route-states";
import { performanceHead } from "@/lib/head";

export const Route = createFileRoute("/mixer")({
  ssr: false,
  head: () =>
    performanceHead(
      "Mixer — AKCIA",
      "Riadenie stavov, serverový odpočet, návrat späť a technické hlásenia živého vystúpenia.",
    ),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(performanceSnapshotQueryOptions),
      context.queryClient.ensureQueryData(recentPerformanceEventsQueryOptions),
    ]),
  errorComponent: PerformanceRouteError,
  notFoundComponent: PerformanceNotFound,
  component: MixerPage,
});

const STATE_BUTTONS: Array<{ state: PerformanceState; className: string; activeClassName: string }> = [
  {
    state: "PREPARING_NEXT_SONG",
    className: "border-status-red/45 bg-status-red/10 text-status-red",
    activeClassName: "border-status-red bg-status-red text-status-red-foreground",
  },
  {
    state: "READY",
    className: "border-status-yellow/45 bg-status-yellow/10 text-status-yellow",
    activeClassName: "border-status-yellow bg-status-yellow text-status-yellow-foreground",
  },
  {
    state: "PERFORMANCE_RUNNING",
    className: "border-status-green/45 bg-status-green/10 text-status-green",
    activeClassName: "border-status-green bg-status-green text-status-green-foreground",
  },
];

const DISPLAY_STATUS = {
  online: { label: "ONLINE", className: "text-status-green" },
  offline: { label: "OFFLINE", className: "text-status-red" },
  connecting: { label: "CONNECTING", className: "text-status-yellow" },
};

function MixerPage() {
  const queryClient = useQueryClient();
  const { data: snapshot, dataUpdatedAt } = useSuspenseQuery(performanceSnapshotQueryOptions);
  const { data: events } = useSuspenseQuery(recentPerformanceEventsQueryOptions);
  const { connectionStatus, displayStatus, displayConnections } = usePerformanceRealtime("mixer");
  const { remainingSeconds } = useSynchronizedCountdown(snapshot, dataUpdatedAt);
  const [duration, setDuration] = useState(0);

  const setStateFn = useServerFn(setMixerState);
  const backtrackFn = useServerFn(backtrackMixer);
  const startFn = useServerFn(startMixerCountdown);
  const cancelFn = useServerFn(cancelCountdown);
  const raiseFn = useServerFn(raiseTechnicalProblem);
  const resolveFn = useServerFn(resolveTechnicalProblem);
  const displayTestFn = useServerFn(startDisplayTest);
  const acknowledgeFn = useServerFn(acknowledgeControllerBlocker);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["performance", "live"] });
    void queryClient.invalidateQueries({ queryKey: ["performance-events", "recent"] });
  };
  const stateMutation = useMutation({ mutationFn: setStateFn, onSuccess: refresh });
  const backtrackMutation = useMutation({ mutationFn: backtrackFn, onSuccess: refresh });
  const startMutation = useMutation({ mutationFn: startFn, onSuccess: refresh });
  const cancelMutation = useMutation({ mutationFn: cancelFn, onSuccess: refresh });
  const raiseMutation = useMutation({ mutationFn: raiseFn, onSuccess: refresh });
  const resolveMutation = useMutation({ mutationFn: resolveFn, onSuccess: refresh });
  const acknowledgeMutation = useMutation({ mutationFn: acknowledgeFn, onSuccess: refresh });

  const displayTestMutation = useMutation({ mutationFn: displayTestFn, onSuccess: refresh });

  const actionError =
    displayTestMutation.error ??
    stateMutation.error ??
    backtrackMutation.error ??
    startMutation.error ??
    cancelMutation.error ??
    raiseMutation.error ??
    resolveMutation.error ??
    acknowledgeMutation.error;
  const incident = snapshot.technical_problem_active;
  const display = DISPLAY_STATUS[displayStatus];
  const timeFormatter = new Intl.DateTimeFormat("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Europe/Bratislava",
  });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <BrandHeader role="MIXER" connectionStatus={connectionStatus} />
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-8">
        {snapshot.controller_blocker_active ? (
          <section role="alert" className="mb-5 rounded-xl border-2 border-status-yellow bg-status-yellow/15 p-5 sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <BellRing className="mt-1 size-8 shrink-0 text-status-yellow" />
                <div>
                  <p className="text-xs font-bold tracking-[0.18em] text-status-yellow">CONTROLLER VYŽADUJE POZORNOSŤ</p>
                  <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">NEMOŽEME ZAČAŤ — NIEČO SA DEJE</h2>
                </div>
              </div>
              <button
                type="button"
                disabled={acknowledgeMutation.isPending}
                onClick={() => acknowledgeMutation.mutate({})}
                className="min-h-12 shrink-0 rounded-lg bg-status-yellow px-5 font-bold text-status-yellow-foreground disabled:opacity-50"
              >
                {acknowledgeMutation.isPending ? "Ukladám…" : "Prebraté"}
              </button>
            </div>
          </section>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <StateOverview snapshot={snapshot} remainingSeconds={remainingSeconds} />
          <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-muted-foreground">
              <Monitor className="size-4" /> DISPLAY HERCI
            </div>
            <div className={`mt-4 flex items-center gap-3 font-display text-4xl font-bold ${display.className}`}>
              <span className="size-3 rounded-full bg-current" /> {display.label}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {displayStatus === "online" ? `${displayConnections} pripojené zariadenie${displayConnections === 1 ? "" : " / zariadenia"}` : "Skontrolujte obrazovku a pripojenie."}
            </p>
            <button type="button" disabled={displayTestMutation.isPending} onClick={() => displayTestMutation.mutate({})} className="mt-4 min-h-12 w-full rounded-lg border border-border bg-secondary px-4 font-bold text-secondary-foreground disabled:opacity-50">
              {displayTestMutation.isPending ? "Spúšťam test…" : "Test displejov (Flash check)"}
            </button>
            <p className="mt-2 text-xs text-muted-foreground">RGB + kombinácie 5 s → čierna 1 s → fialová 3 s → čierna 1 s → aktuálny stav.</p>
          </section>
        </div>

        <div className="mt-5"><ActionError error={actionError} /></div>

        <section className="mt-5 rounded-xl border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-[0.18em] text-muted-foreground">STAV VYSTÚPENIA</p>
              <h2 className="mt-1 font-display text-3xl font-bold">Manuálne prepnutie</h2>
            </div>
            <button
              type="button"
              disabled={!snapshot.previous_performance_state || incident || backtrackMutation.isPending}
              onClick={() => backtrackMutation.mutate({})}
              className="flex min-h-12 items-center gap-2 rounded-lg border border-border bg-secondary px-4 font-bold text-secondary-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Undo2 className="size-5" /> {backtrackMutation.isPending ? "Vraciam…" : "Späť o krok"}
            </button>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {STATE_BUTTONS.map((button) => {
              const content = PERFORMANCE_STATE_CONTENT[button.state];
              const active = snapshot.current_performance_state === button.state && !snapshot.countdown_active;
              return (
                <button
                  key={button.state}
                  type="button"
                  aria-pressed={active}
                  disabled={incident || stateMutation.isPending}
                  onClick={() => stateMutation.mutate({ data: { state: button.state } })}
                  className={`min-h-28 rounded-xl border-2 px-4 py-4 text-left transition-opacity disabled:cursor-not-allowed disabled:opacity-40 ${active ? button.activeClassName : button.className}`}
                >
                  <span className="block text-xs font-bold tracking-[0.18em]">{content.color.toUpperCase()}</span>
                  <span className="mt-2 block font-display text-2xl font-bold leading-none">{content.label}</span>
                  {active ? <Check className="mt-3 size-5" /> : null}
                </button>
              );
            })}
          </div>
          {snapshot.countdown_active ? <p className="mt-3 text-xs text-muted-foreground">Manuálna zmena stavu zruší prebiehajúci odpočet.</p> : null}
        </section>

        <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
          <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <RotateCcw className="size-6 text-primary" />
              <div>
                <p className="text-xs font-bold tracking-[0.18em] text-muted-foreground">MIXER ONLY</p>
                <h2 className="font-display text-3xl font-bold">Odpočet a štart</h2>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-6 gap-2" aria-label="Dĺžka odpočtu v sekundách">
              {Array.from({ length: 11 }, (_, value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={duration === value}
                  disabled={incident || snapshot.countdown_active}
                  onClick={() => setDuration(value)}
                  className={`min-h-11 rounded-lg border font-mono text-sm font-bold disabled:opacity-40 ${duration === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-secondary-foreground"}`}
                >
                  {value}s
                </button>
              ))}
            </div>
            {snapshot.countdown_active ? (
              <div className="mt-5 rounded-xl border border-status-yellow/40 bg-status-yellow/10 p-5 text-center">
                <p className="text-xs font-bold tracking-[0.18em] text-status-yellow">ODPOČÍTAVANIE PREBIEHA</p>
                <p className="mt-2 font-display text-8xl font-bold leading-none text-status-yellow tabular-nums">{remainingSeconds}</p>
                <button
                  type="button"
                  disabled={cancelMutation.isPending || !snapshot.countdown_id}
                  onClick={() => {
                    if (snapshot.countdown_id) cancelMutation.mutate({ data: { countdownId: snapshot.countdown_id } });
                  }}
                  className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-lg border border-status-yellow/50 px-5 font-bold text-status-yellow disabled:opacity-40"
                >
                  <Square className="size-4" /> {cancelMutation.isPending ? "Ruším…" : "Zrušiť odpočet"}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={incident || startMutation.isPending}
                onClick={() => startMutation.mutate({ data: { duration } })}
                className="mt-5 flex min-h-20 w-full items-center justify-center gap-3 rounded-xl bg-status-green px-5 font-display text-3xl font-bold text-status-green-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play className="size-7 fill-current" />
                {startMutation.isPending ? "SPÚŠŤAM…" : duration === 0 ? "SPUSTIŤ ŠTART" : `ŠTART O ${duration} S`}
              </button>
            )}
            {snapshot.controller_blocker_active ? <p className="mt-3 text-sm font-semibold text-status-yellow">Controller hlási problém. Pred štartom overte situáciu.</p> : null}
          </section>

          <section className={`rounded-xl border p-5 sm:p-6 ${incident ? "border-status-red bg-status-red/10" : "border-border bg-card"}`}>
            <div className="flex items-center gap-3">
              <ShieldAlert className="size-6 text-status-red" />
              <div>
                <p className="text-xs font-bold tracking-[0.18em] text-muted-foreground">PRIORITNÝ INCIDENT</p>
                <h2 className="font-display text-3xl font-bold">Hlásenie chýb</h2>
              </div>
            </div>
            {incident ? (
              <div className="mt-5">
                <p className="font-display text-3xl font-bold leading-tight text-status-red">{snapshot.technical_problem_message}</p>
                <p className="mt-3 text-sm text-muted-foreground">Herci vidia iba červenú obrazovku. Odpočet je zrušený.</p>
                <button
                  type="button"
                  disabled={resolveMutation.isPending}
                  onClick={() => resolveMutation.mutate({})}
                  className="mt-5 flex min-h-16 w-full items-center justify-center gap-2 rounded-xl bg-status-green px-5 font-display text-2xl font-bold text-status-green-foreground disabled:opacity-50"
                >
                  <Check className="size-6" /> {resolveMutation.isPending ? "UKLADÁM…" : "PROBLÉM VYRIEŠENÝ"}
                </button>
              </div>
            ) : (
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {(Object.entries(PROBLEM_PRESETS) as Array<[ProblemCode, (typeof PROBLEM_PRESETS)[ProblemCode]]>).map(([code, preset]) => (
                  <button
                    key={code}
                    type="button"
                    disabled={raiseMutation.isPending}
                    onClick={() => raiseMutation.mutate({ data: { code } })}
                    className="flex min-h-14 items-center gap-3 rounded-lg border border-status-red/35 bg-status-red/10 px-4 text-left font-bold text-status-red disabled:opacity-50"
                  >
                    <AlertTriangle className="size-5 shrink-0" /> {preset.label}
                  </button>
                ))}
                <p className="text-xs leading-relaxed text-muted-foreground sm:col-span-2">Hlásenie okamžite zruší odpočet, a diskrétne zavolá Controller. Display=RED</p>
              </div>
            )}
          </section>
        </div>

        <section className="mt-5 rounded-xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <History className="size-5 text-muted-foreground" />
            <h2 className="font-display text-2xl font-bold">Posledné udalosti</h2>
          </div>
          <ol className="mt-4 divide-y divide-border">
            {events.map((event) => (
              <li key={event.id} className="grid gap-1 py-3 sm:grid-cols-[100px_minmax(0,1fr)] sm:gap-4">
                <time className="font-mono text-xs text-muted-foreground">{timeFormatter.format(new Date(event.created_at))}</time>
                <span className="text-sm">{event.message}</span>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
