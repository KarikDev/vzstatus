import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { performanceSnapshotSchema } from "./performance-shared";
import { getRecentPerformanceEvents } from "./performance.functions";

export const performanceSnapshotQueryOptions = queryOptions({
  queryKey: ["performance", "live"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("get_performance_snapshot");
    if (error) throw new Error("Aktuálny stav sa nepodarilo načítať.");
    return performanceSnapshotSchema.parse(data);
  },
  staleTime: 0,
  // Realtime is the primary update path; polling is a fallback if a websocket
  // is interrupted or the Supabase publication is temporarily unavailable.
  refetchInterval: 1_000,
  refetchIntervalInBackground: true,
  refetchOnReconnect: "always",
  refetchOnWindowFocus: "always",
  structuralSharing: (oldData, newData) => {
    const oldSnapshot = performanceSnapshotSchema.safeParse(oldData);
    const newSnapshot = performanceSnapshotSchema.safeParse(newData);
    if (oldSnapshot.success && newSnapshot.success && oldSnapshot.data.revision > newSnapshot.data.revision) {
      return oldSnapshot.data;
    }
    return newData;
  },
});

export const recentPerformanceEventsQueryOptions = queryOptions({
  queryKey: ["performance-events", "recent"],
  queryFn: async () => getRecentPerformanceEvents(),
  staleTime: 0,
  // Events use server-side reads; refresh them independently of the state
  // websocket so requests and acknowledgements still appear if Realtime drops.
  refetchInterval: 1_500,
  refetchIntervalInBackground: true,
  refetchOnReconnect: "always",
  refetchOnWindowFocus: "always",
});
