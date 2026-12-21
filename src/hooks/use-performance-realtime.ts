import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { performanceSnapshotSchema, type PerformanceSnapshot } from "@/lib/performance-shared";

export type ConnectionStatus = "connecting" | "online" | "offline";
type DeviceRole = "mixer" | "controller" | "display";

export function usePerformanceRealtime(role: DeviceRole) {
  const queryClient = useQueryClient();
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("connecting");
  const [displayConnections, setDisplayConnections] = useState(0);

  useEffect(() => {
    let hasConnected = false;
    const instanceId = crypto.randomUUID();

    const refreshState = () => {
      void queryClient.invalidateQueries({ queryKey: ["performance", "live"] });
      void queryClient.invalidateQueries({ queryKey: ["performance-events", "recent"] });
    };

    const stateChannel = supabase
      .channel(`performance-state-${instanceId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "performance_state",
          filter: "id=eq.live",
        },
        (payload) => {
          const snapshot = performanceSnapshotSchema.parse({
            ...payload.new,
            server_time: payload.new["updated_at"],
          });
          queryClient.setQueryData<PerformanceSnapshot>(["performance", "live"], (current) =>
            !current || snapshot.revision >= current.revision ? snapshot : current,
          );
          void queryClient.invalidateQueries({ queryKey: ["performance-events", "recent"] });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "performance_events",
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["performance-events", "recent"] });
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setConnectionStatus("online");
          const queryState = queryClient.getQueryState(["performance", "live"]);
          const isStale = !queryState || Date.now() - queryState.dataUpdatedAt > 10_000;
          if ((hasConnected || isStale) && queryState?.fetchStatus !== "fetching") refreshState();
          hasConnected = true;
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setConnectionStatus("offline");
        } else if (status === "CLOSED") {
          setConnectionStatus("connecting");
        }
      });

    const presenceChannel = supabase
      .channel("akcia-live-presence", { config: { presence: { key: instanceId } } })
      .on("presence", { event: "sync" }, () => {
        const devices = Object.values(presenceChannel.presenceState()).flat() as Array<{
          role?: DeviceRole;
        }>;
        setDisplayConnections(devices.filter((device) => device.role === "display").length);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void presenceChannel.track({ role, joined_at: new Date().toISOString() });
        }
      });

    return () => {
      void supabase.removeChannel(stateChannel);
      void supabase.removeChannel(presenceChannel);
    };
  }, [queryClient, role]);

  return {
    connectionStatus,
    displayStatus: (displayConnections > 0 ? "online" : connectionStatus === "online" ? "offline" : "connecting") as ConnectionStatus,
    displayConnections,
  };
}
