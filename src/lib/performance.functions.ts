import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { performanceStateSchema, problemCodeSchema, cueTitleSchema, cueItemsSchema } from "./performance-shared";
import {
  setActiveCue,
  updateCueListItems,
  toggleCueListState,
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
  createVolumeRequest,
  acknowledgeVolumeRequest,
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

export const selectMixerCue = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ cue: cueTitleSchema }).parse(input))
  .handler(async ({ data }) => setActiveCue(data.cue, "MIXER"));
export const selectControllerCue = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ cue: cueTitleSchema }).parse(input))
  .handler(async ({ data }) => setActiveCue(data.cue, "CONTROLLER"));
export const updateCueList = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ items: cueItemsSchema }).parse(input))
  .handler(async ({ data }) => updateCueListItems(data.items));
export const toggleCueList = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ enabled: z.boolean() }).parse(input))
  .handler(async ({ data }) => toggleCueListState(data.enabled));

export const submitVolumeRequest = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({
    request: z.enum(["MIC_UP", "MIC_DOWN", "MUSIC_UP", "MUSIC_DOWN"]),
  }).parse(input))
  .handler(async ({ data }) => createVolumeRequest(data.request));

export const confirmVolumeRequest = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ eventId: z.number().int().positive() }).parse(input))
  .handler(async ({ data }) => acknowledgeVolumeRequest(data.eventId));
