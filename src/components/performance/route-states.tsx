import { AlertTriangle } from "lucide-react";
import { useRouter } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";

export function PerformanceRouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 text-foreground">
      <div className="w-full max-w-lg rounded-xl border border-status-red/40 bg-card p-8 text-center">
        <AlertTriangle className="mx-auto size-10 text-status-red" />
        <h1 className="mt-5 font-display text-4xl font-bold">Stav sa nenačítal</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {error instanceof Error ? error.message : "Skontrolujte pripojenie a skúste to znova."}
        </p>
        <button
          type="button"
          className="mt-6 min-h-12 rounded-lg bg-primary px-6 font-bold text-primary-foreground"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Skúsiť znova
        </button>
      </div>
    </main>
  );
}

export function PerformanceNotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 text-foreground">
      <p className="text-muted-foreground">Živý stav vystúpenia nie je dostupný.</p>
    </main>
  );
}
