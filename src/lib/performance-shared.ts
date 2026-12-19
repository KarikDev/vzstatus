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
    label: "PRIPRAVUJEM ĎALŠIU PESNIČKU",
    shortLabel: "Nepripravené",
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
    message: "MIXER MÁ TECHNICKÝ PROBLÉM, VYŽADUJE SA ASISTENCIA!",
  },
  AUDIO: {
    label: "Zvuk / audio",
    message: "MIXER HLÁSI PROBLÉM SO ZVUKOM, VYŽADUJE SA ASISTENCIA!",
  },
  BACKTRACK: {
    label: "Backtrack / prehrávanie",
    message: "MIXER HLÁSI PROBLÉM S BACKTRACKOM, VYŽADUJE SA ASISTENCIA!",
  },
  VIDEO: {
    label: "Video / projekcia",
    message: "MIXER HLÁSI PROBLÉM S VIDEOM, VYŽADUJE SA ASISTENCIA!",
  },
  OTHER: {
    label: "Iná chyba",
    message: "MIXER HLÁSI CHYBU, VYŽADUJE SA ASISTENCIA!",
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

export type DisplayColor = "red" | "yellow" | "black" | "green";

export function getDisplayPresentation(
  snapshot: PerformanceSnapshot,
  remainingSeconds: number,
  blackPhase: boolean,
  countdownEnded: boolean,
): { color: DisplayColor } {
  if (snapshot.technical_problem_active) return { color: "red" };
  if (snapshot.countdown_active) {
    if (countdownEnded) return { color: "green" };
    const blinking = isCountdownBlinking(snapshot.countdown_duration, remainingSeconds);
    return { color: blinking && blackPhase ? "black" : "yellow" };
  }
  return { color: PERFORMANCE_STATE_CONTENT[snapshot.current_performance_state].color };
}
