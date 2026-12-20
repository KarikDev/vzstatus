import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { performanceStateSchema, problemCodeSchema } from "./performance-shared";
import {
  backtrackMixerState,
  cancelMixerCountdown,
  clearControllerBlockerAlert,
  clearMixerControllerBlocker,
  getRecentEvents,
  raiseMixerProblem,
  reportControllerBlockerAlert,
  resolveMixerProblem,
  setMixerPerformanceState,
  startMixerPerformance,
  startMixerDisplayTest,
} from "./performance.server";

export const getRecentPerformanceEvents = createServerFn({ method: "GET" }).handler(async () =>
  getRecentEvents(),
);

export const setMixerState = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ state: performanceStateSchema }).parse(input))
  .handler(async ({ data }) => setMixerPerformanceState(data.state));

export const backtrackMixer = createServerFn({ method: "POST" }).handler(async () =>
  backtrackMixerState(),
);

export const startMixerCountdown = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ duration: z.number().int().min(0).max(10) }).parse(input),
  )
  .handler(async ({ data }) => startMixerPerformance(data.duration));

export const cancelCountdown = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ countdownId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => cancelMixerCountdown(data.countdownId));

export const raiseTechnicalProblem = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ code: problemCodeSchema }).parse(input))
  .handler(async ({ data }) => raiseMixerProblem(data.code));

export const resolveTechnicalProblem = createServerFn({ method: "POST" }).handler(async () =>
  resolveMixerProblem(),
);

export const acknowledgeControllerBlocker = createServerFn({ method: "POST" }).handler(async () =>
  clearMixerControllerBlocker(),
);

export const reportControllerBlocker = createServerFn({ method: "POST" }).handler(async () =>
  reportControllerBlockerAlert(),
);

export const withdrawControllerBlocker = createServerFn({ method: "POST" }).handler(async () =>
  clearControllerBlockerAlert(),
);

export const startDisplayTest = createServerFn({ method: "POST" }).handler(async () => startMixerDisplayTest());
