import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, AudioWaveform, Monitor, Radio, SlidersHorizontal } from "lucide-react";
import { performanceHead } from "@/lib/head";

export const Route = createFileRoute("/")({
  head: () =>
    performanceHead(
      "AKCIA — Performance Control System",
      "Vyberte Mixer, Controller alebo Display pre synchronizované riadenie živého vystúpenia.",
    ),
  component: HomePage,
});

const MODES = [
  {
    to: "/mixer" as const,
    title: "Mixer",
    subtitle: "Hlavné riadenie vystúpenia",
    description: "Stavy, odpočet, späť o krok a technické hlásenia.",
    icon: SlidersHorizontal,
    accent: "bg-status-green text-status-green-foreground",
  },
  {
    to: "/controller" as const,
    title: "Controller",
    subtitle: "Prehľad a diskrétna asistencia",
    description: "Sleduje stav a upozorní Mixer, keď nie je možné začať.",
    icon: Radio,
    accent: "bg-status-yellow text-status-yellow-foreground",
  },
  {
    to: "/display-choose" as const,
    title: "Display",
    subtitle: "Obrazovky pre hercov",
    description: "Celoplošný, zďaleka čitateľný stav bez ovládania.",
    icon: Monitor,
    accent: "bg-status-red text-status-red-foreground",
  },
];

function HomePage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="flex items-center gap-4">
          <span className="flex size-14 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <AudioWaveform className="size-8" strokeWidth={2.5} />
          </span>
          <div>
            <p className="font-display text-4xl font-bold leading-none tracking-[0.12em]">AKCIA</p>
            <p className="mt-1 text-[11px] font-semibold tracking-[0.22em] text-muted-foreground">PERFORMANCE CONTROL SYSTEM</p>
          </div>
        </header>

        <section className="mt-16 max-w-3xl sm:mt-24">
          <p className="text-xs font-bold tracking-[0.2em] text-primary">LIVE SHOW CONTROL</p>
          <h1 className="mt-4 font-display text-5xl font-bold leading-[0.95] tracking-tight sm:text-7xl">
            Vyberte svoj režim.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Jedno vystúpenie. Jeden spoločný stav. Všetky obrazovky okamžite synchronizované.
          </p>
        </section>

        <section className="mt-10 grid gap-4 lg:grid-cols-3" aria-label="Dostupné režimy">
          {MODES.map((mode, index) => {
            const Icon = mode.icon;
            return (
              <Link
                key={mode.to}
                to={mode.to}
                className="group flex min-h-72 flex-col rounded-xl border border-border bg-card p-6 transition-colors duration-200 hover:border-primary/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
              >
                <div className="flex items-start justify-between">
                  <span className={`flex size-14 items-center justify-center rounded-xl ${mode.accent}`}>
                    <Icon className="size-7" strokeWidth={2.25} />
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">0{index + 1}</span>
                </div>
                <div className="mt-auto pt-10">
                  <p className="text-xs font-semibold text-muted-foreground">{mode.subtitle}</p>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <h2 className="font-display text-4xl font-bold tracking-wide">{mode.title}</h2>
                    <ArrowUpRight className="size-6 text-muted-foreground transition-transform duration-200 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-primary" />
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{mode.description}</p>
                </div>
              </Link>
            );
          })}
        </section>

        <footer className="mt-10 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="size-2 rounded-full bg-status-green" />
          Zmeny sa prenášajú v reálnom čase cez zabezpečené pripojenie.
        </footer>
      </div>
    </main>
  );
}
