import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { performanceSnapshotQueryOptions } from "@/lib/performance-queries";
import { getDisplayPresentation, getDisplayTestColor, isCountdownBlinking } from "@/lib/performance-shared";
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
  purple: "bg-status-purple",
  "rgb-red": "bg-lightcheck-red",
  "rgb-green": "bg-lightcheck-green",
  "rgb-blue": "bg-lightcheck-blue",
  "rgb-yellow": "bg-lightcheck-yellow",
  cyan: "bg-lightcheck-cyan",
  magenta: "bg-lightcheck-magenta",
  white: "bg-lightcheck-white",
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

  if (connectionLost) {
    return <main data-testid="actor-display" data-color="black" className="min-h-svh w-full cursor-none select-none overflow-hidden bg-black" />;
  }

  const testColor = getDisplayTestColor(snapshot.display_test_started_at, synchronizedNow);
  const color = testColor ?? presentation.color;
  const showNumber = !testColor && !snapshot.technical_problem_active && snapshot.countdown_active && !countdownEnded && isCountdownBlinking(snapshot.countdown_duration, remainingSeconds);

  // Číslo je jediný obsah počas blikania; nula sa nikdy nevykreslí.
  return (
    <main
      data-testid="actor-display"
      data-color={color}
      className={`relative min-h-svh w-full cursor-none select-none overflow-hidden ${DISPLAY_COLORS[color]}`}
    >
      {showNumber ? <span data-testid="actor-countdown" className="absolute inset-x-0 bottom-8 text-center font-display text-[clamp(6rem,20vh,16rem)] font-bold leading-none text-foreground" style={{ textShadow: "0 2px 8px black" }}>{remainingSeconds}</span> : null}
    </main>
  );
}
