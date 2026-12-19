import { Activity, AudioWaveform } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { ConnectionStatus } from "@/hooks/use-performance-realtime";

const CONNECTION_CONTENT = {
  online: { label: "Pripojené", className: "text-status-green" },
  connecting: { label: "Pripájam…", className: "text-status-yellow" },
  offline: { label: "Spojenie prerušené", className: "text-status-red" },
};

export function BrandHeader({
  role,
  connectionStatus,
}: {
  role: string;
  connectionStatus: ConnectionStatus;
}) {
  const connection = CONNECTION_CONTENT[connectionStatus];

  return (
    <header className="border-b border-border bg-background/95">
      <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="group flex min-w-0 items-center gap-3" aria-label="Späť na výber režimu">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <AudioWaveform className="size-6" strokeWidth={2.5} />
          </span>
          <span className="min-w-0">
            <span className="block font-display text-2xl font-bold tracking-[0.12em] text-foreground">AKCIA</span>
            <span className="block truncate text-[10px] font-semibold tracking-[0.2em] text-muted-foreground">PERFORMANCE CONTROL</span>
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-3 sm:gap-5">
          <span className="hidden text-xs font-bold tracking-[0.18em] text-muted-foreground sm:block">{role}</span>
          <span className={`flex items-center gap-2 text-xs font-semibold ${connection.className}`}>
            <Activity className="size-4" />
            <span className="hidden sm:inline">{connection.label}</span>
          </span>
        </div>
      </div>
    </header>
  );
}
