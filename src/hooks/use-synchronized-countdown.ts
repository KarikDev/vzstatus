import { useEffect, useState } from "react";
import type { PerformanceSnapshot } from "@/lib/performance-shared";
import { getRemainingSeconds } from "@/lib/performance-shared";

export function useSynchronizedCountdown(
  snapshot: PerformanceSnapshot,
  dataUpdatedAt: number,
) {
  const [now, setNow] = useState(() => Date.parse(snapshot.server_time));
  const serverOffset = Date.parse(snapshot.server_time) - dataUpdatedAt;

  useEffect(() => {
    setNow(Date.now());
    if (!snapshot.countdown_active) return;
    const interval = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(interval);
  }, [snapshot.countdown_active, snapshot.countdown_ends_at, snapshot.server_time]);

  const synchronizedNow = now + serverOffset;
  const remainingSeconds = snapshot.countdown_ends_at
    ? getRemainingSeconds(snapshot.countdown_ends_at, synchronizedNow)
    : 0;

  return { remainingSeconds, synchronizedNow };
}
