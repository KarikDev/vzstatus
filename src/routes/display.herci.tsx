import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { performanceSnapshotQueryOptions } from "@/lib/performance-queries";
import { getDisplayPresentation } from "@/lib/performance-shared";
import { usePerformanceRealtime, type ConnectionStatus } from "@/hooks/use-performance-realtime";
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

const CONNECTION_LOST_AFTER_MS = 5000;

// Drží obrazovku zapnutú (Screen Wake Lock). Po návrate na kartu alebo
// po klepnutí si ju vypýta znova.
function useKeepScreenAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;

    const request = async () => {
      if (cancelled || document.visibilityState !== "visible") return;
      if (!("wakeLock" in navigator)) return;
      try {
        lock = await navigator.wakeLock.request("screen");
      } catch {
        // Prehliadač odmietol - skúsime znova pri ďalšom klepnutí.
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") void request();
    };

    void request();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointerdown", request);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointerdown", request);
      void lock?.release().catch(() => undefined);
    };
  }, []);
}

type FullscreenElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type FullscreenDocument = Document & { webkitFullscreenElement?: Element | null };

// Prepne na celú obrazovku hneď po vstupe. Prehliadače to povolia až po
// prvom dotyku/klávese, takže ak automatický pokus zlyhá, stačí raz klepnúť.
// Ak niekto z celej obrazovky vyjde, ďalšie klepnutie ju zapne znova.
function useAutoFullscreen() {
  useEffect(() => {
    const element = document.documentElement as FullscreenElement;
    const doc = document as FullscreenDocument;

    const enter = () => {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) return;
      try {
        const result = element.requestFullscreen
          ? element.requestFullscreen({ navigationUI: "hide" })
          : element.webkitRequestFullscreen?.();
        if (result && typeof (result as Promise<void>).catch === "function") {
          (result as Promise<void>).catch(() => undefined);
        }
      } catch {
        // Nepodporované (napr. iPhone Safari) - ticho ignorovať.
      }
    };

    enter();
    window.addEventListener("pointerdown", enter);
    window.addEventListener("keydown", enter);

    return () => {
      window.removeEventListener("pointerdown", enter);
      window.removeEventListener("keydown", enter);
    };
  }, []);
}

// Zistí, či je spojenie preč nepretržite aspoň 5 sekúnd.
// Spojenie je v poriadku, iba ak naraz platí:
//  - prehliadač hlási, že je online,
//  - posledný ping na vlastnú stránku prešiel,
//  - realtime kanál je "online".
function useConnectionLost(realtimeStatus: ConnectionStatus) {
  const [browserOnline, setBrowserOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [pingOk, setPingOk] = useState(true);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    let stopped = false;

    const ping = async () => {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 1500);
      try {
        // Akákoľvek odpoveď servera (aj 404) znamená, že sieť funguje.
        await fetch(`/favicon.ico?ping=${Date.now()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!stopped) setPingOk(true);
      } catch {
        if (!stopped) setPingOk(false);
      } finally {
        window.clearTimeout(timeout);
      }
    };

    void ping();
    const interval = window.setInterval(ping, 1000);
    return () => {
      stopped = true;
      window.clearInterval(interval);
    };
  }, []);

  const connected = browserOnline && pingOk && realtimeStatus === "online";

  useEffect(() => {
    if (connected) {
      setLost(false);
      return;
    }
    const timeout = window.setTimeout(() => setLost(true), CONNECTION_LOST_AFTER_MS);
    return () => window.clearTimeout(timeout);
  }, [connected]);

  return lost;
}

function ActorDisplayPage() {
  const { data: snapshot, dataUpdatedAt } = useSuspenseQuery(performanceSnapshotQueryOptions);
  const { connectionStatus } = usePerformanceRealtime("display");
  useKeepScreenAwake();
  useAutoFullscreen();
  const connectionLost = useConnectionLost(connectionStatus);
  const { remainingSeconds, countdownEnded, synchronizedNow } = useSynchronizedCountdown(
    snapshot,
    dataUpdatedAt,
  );
  const blackPhase = Math.floor(synchronizedNow / 500) % 2 === 1;
  const presentation = getDisplayPresentation(snapshot, remainingSeconds, blackPhase, countdownEnded);

  // Jediná výnimka z pravidla "iba farba": keď vypadne internet, herci
  // nesmú ostať na zaseknutej farbe, takže uvidia čiernu a červené varovanie.
  if (connectionLost) {
    return (
      <main className="flex min-h-svh w-full cursor-none select-none flex-col items-center justify-center gap-6 overflow-hidden bg-black p-6 text-center">
        <p className="text-5xl font-extrabold uppercase leading-tight text-status-red sm:text-7xl">
          Vypadol internet
        </p>
        <p className="text-4xl font-extrabold uppercase leading-tight text-status-red sm:text-6xl">
          Treba informovať IT
        </p>
      </main>
    );
  }

  // Herci vidia IBA farbu - žiadny text, štítky ani čísla.
  return (
    <main
      className={`min-h-svh w-full cursor-none select-none overflow-hidden ${DISPLAY_COLORS[presentation.color]}`}
    />
  );
}
