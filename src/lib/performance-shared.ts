import { z } from "zod";

export const performanceStateSchema = z.enum([
  "PREPARING_NEXT_SONG",
  "READY",
  "PERFORMANCE_RUNNING",
]);

export type PerformanceState = z.infer<typeof performanceStateSchema>;

export const problemCodeSchema = z.enum([
  "TECHNICAL",
  "AUDIO",
  "BACKTRACK",
  "VIDEO",
  "OTHER",
]);

export type ProblemCode = z.infer<typeof problemCodeSchema>;

export const performanceSnapshotSchema = z.object({
  id: z.literal("live"),
  current_performance_state: performanceStateSchema,
  previous_performance_state: performanceStateSchema.nullable(),
  technical_problem_active: z.boolean(),
  technical_problem_code: problemCodeSchema.nullable(),
  technical_problem_message: z.string().nullable(),
  controller_blocker_active: z.boolean(),
  controller_blocker_message: z.string().nullable(),
  controller_blocker_at: z.string().nullable(),
  countdown_active: z.boolean(),
  countdown_duration: z.number().int().min(0).max(10),
  countdown_ends_at: z.string().nullable(),
  countdown_id: z.string().uuid().nullable(),
  display_test_started_at: z.string().nullable().default(null),
  revision: z.number(),
  updated_at: z.string(),
  server_time: z.string(),
});

export type PerformanceSnapshot = z.infer<typeof performanceSnapshotSchema>;

export const PERFORMANCE_STATE_CONTENT: Record<
  PerformanceState,
  { label: string; shortLabel: string; color: "red" | "yellow" | "green" }
> = {
  PREPARING_NEXT_SONG: {
    label: "Pripravujem",
    shortLabel: "Príprava",
    color: "red",
  },
  READY: {
    label: "PRIPRAVENÝ, ČAKÁM",
    shortLabel: "Pripravený",
    color: "yellow",
  },
  PERFORMANCE_RUNNING: {
    label: "ŠTART",
    shortLabel: "Vystúpenie beží",
    color: "green",
  },
};

export const PROBLEM_PRESETS: Record<ProblemCode, { label: string; message: string }> = {
  TECHNICAL: {
    label: "Technický problém",
    message: "TECHNICKÝ PROBLÉM, VYŽADUJE SA ASISTENCIA!",
  },
  AUDIO: {
    label: "Zvuk / audio",
    message: "PROBLÉM SO ZVUKOM, VYŽADUJE SA ASISTENCIA!",
  },
  BACKTRACK: {
    label: "Backtrack / prehrávanie",
    message: "PROBLÉM S BACKTRACKOM, VYŽADUJE SA ASISTENCIA!",
  },
  VIDEO: {
    label: "Video / projekcia",
    message: "PROBLÉM S VIDEOM, VYŽADUJE SA ASISTENCIA!",
  },
  OTHER: {
    label: "Iná chyba",
    message: "INÁ CHYBA, VYŽADUJE SA ASISTENCIA!",
  },
};

export function getRemainingSeconds(endsAt: string, synchronizedNow: number) {
  return Math.max(0, Math.ceil((Date.parse(endsAt) - synchronizedNow) / 1000));
}

// Blikanie od 3 s, ak je celý odpočet <= 5 s, inak od 5 s.
export function getBlinkThreshold(totalDuration: number) {
  return totalDuration <= 5 ? 3 : 5;
}

export function isCountdownBlinking(totalDuration: number, remainingSeconds: number) {
  return remainingSeconds > 0 && remainingSeconds <= getBlinkThreshold(totalDuration);
}

export type DisplayColor = "red" | "yellow" | "black" | "green" | "purple" | "rgb-red" | "rgb-green" | "rgb-blue" | "rgb-yellow" | "cyan" | "magenta" | "white";

export function getDisplayTestColor(startedAt: string | null, now: number): DisplayColor | null {
  if (!startedAt) return null;
  const elapsed = now - Date.parse(startedAt);
  if (elapsed < 0 || elapsed >= 10000) return null;
  if (elapsed >= 9000) return "black";
  if (elapsed >= 6000) return "purple";
  if (elapsed >= 5000) return "black";
  const colors: DisplayColor[] = ["rgb-red", "rgb-green", "rgb-blue", "rgb-yellow", "cyan", "magenta", "white"];
  return colors[Math.floor(elapsed / (5000 / colors.length))] ?? "white";
}

export function getDisplayPresentation(
  snapshot: PerformanceSnapshot,
  remainingSeconds: number,
  blackPhase: boolean,
  countdownEnded = false,
): { color: DisplayColor } {
  if (snapshot.technical_problem_active) return { color: "red" };
  if (snapshot.countdown_active) {
    if (countdownEnded) return { color: "green" };
    const blinking = isCountdownBlinking(snapshot.countdown_duration, remainingSeconds);
    return { color: blinking && blackPhase ? "black" : "yellow" };
  }
  return { color: PERFORMANCE_STATE_CONTENT[snapshot.current_performance_state].color };
}
