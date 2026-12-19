import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Monitor, Users } from "lucide-react";
import { performanceHead } from "@/lib/head";

export const Route = createFileRoute("/display-choose")({
  head: () =>
    performanceHead(
      "Výber Display obrazovky — AKCIA",
      "Vyberte celoplošnú obrazovku stavu vystúpenia pre hercov.",
    ),
  component: DisplayChoosePage,
});

function DisplayChoosePage() {
  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Späť na režimy
        </Link>
        <div className="mt-12">
          <p className="text-xs font-bold tracking-[0.2em] text-primary">DISPLAY</p>
          <h1 className="mt-3 font-display text-5xl font-bold sm:text-6xl">Vyberte obrazovku</h1>
          <p className="mt-4 text-muted-foreground">Otvorte ju na zariadení, ktoré herci vidia počas vystúpenia.</p>
        </div>
        <Link
          to="/display/herci"
          className="group mt-10 flex min-h-56 items-center gap-5 rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary/60 sm:p-8"
        >
          <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-status-red text-status-red-foreground">
            <Users className="size-8" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><Monitor className="size-4" /> Celoplošný stav</span>
            <span className="mt-2 block font-display text-5xl font-bold">Herci</span>
            <span className="mt-2 block text-sm text-muted-foreground">RED · YELLOW · GREEN · synchronizovaný odpočet</span>
          </span>
          <ArrowRight className="size-7 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
        </Link>
      </div>
    </main>
  );
}
