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
});
