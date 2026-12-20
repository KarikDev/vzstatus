import { useEffect, useState } from "react";
import type { PerformanceSnapshot } from "@/lib/performance-shared";
import { getRemainingSeconds } from "@/lib/performance-shared";

export function useSynchronizedCountdown(
  snapshot: PerformanceSnapshot,
  dataUpdatedAt: number,
) {
  const [now, setNow] = useState(() => Date.now());
  const serverOffset = Date.parse(snapshot.server_time) - dataUpdatedAt;

  useEffect(() => {
    setNow(Date.now());
    if (!snapshot.countdown_active && !snapshot.display_test_started_at) return;
    const interval = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(interval);
  }, [snapshot.countdown_active, snapshot.countdown_ends_at, snapshot.server_time, snapshot.display_test_started_at]);

  const synchronizedNow = now + serverOffset;
  const rawRemaining = snapshot.countdown_ends_at
    ? getRemainingSeconds(snapshot.countdown_ends_at, synchronizedNow)
    : 0;

  // Start the moment the end time is reached, with no extra "0" second.
  const countdownEnded = snapshot.countdown_active && rawRemaining <= 0;

  // The visible number never drops to 0.
  const remainingSeconds = snapshot.countdown_active ? Math.max(1, rawRemaining) : rawRemaining;

  return { remainingSeconds, countdownEnded, synchronizedNow };
}
