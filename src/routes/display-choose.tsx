import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight, Monitor } from "lucide-react";
import { performanceHead } from "@/lib/head";

export const Route = createFileRoute("/display-choose")({
  head: () => performanceHead(
    "Výber displeja — AKCIA",
    "Vyberte obrazovku pre hercov pred otvorením živého displeja.",
  ),
  component: DisplayChoosePage,
});

function DisplayChoosePage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <Link to="/" className="inline-flex min-h-12 items-center gap-2 text-sm font-semibold text-muted-foreground">
          <ArrowLeft className="size-4" /> Späť na výber režimu
        </Link>
        <p className="mt-12 text-xs font-bold tracking-[0.2em] text-primary">AKCIA / DISPLAY</p>
        <h1 className="mt-4 font-display text-5xl font-bold sm:text-7xl">Vyberte displej.</h1>
        <p className="mt-5 text-muted-foreground">Ťuknite na Herec a otvorte živú obrazovku.</p>
        <Link to="/display/herci" className="mt-8 flex min-h-48 items-center gap-5 rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring">
          <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-status-red text-status-red-foreground"><Monitor className="size-8" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-4xl font-bold">Herec</h2>
            <p className="mt-2 text-sm text-muted-foreground">Farba stavu a odpočet počas blikania. Bez ovládania.</p>
          </div>
          <ArrowUpRight className="size-6 shrink-0 text-primary" />
        </Link>
      </div>
    </main>
  );
}
