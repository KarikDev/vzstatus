import { startRun } from "@lovable.dev/workflows-sdk";
import type { PerformanceState, ProblemCode } from "./performance-shared";
import { PROBLEM_PRESETS, performanceSnapshotSchema } from "./performance-shared";
import { performanceCountdown } from "./workflows/performance-countdown";

async function getAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function throwIfError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export async function setMixerPerformanceState(state: PerformanceState) {
  const admin = await getAdmin();
  const { error } = await admin.rpc("set_performance_state", { p_state: state });
  throwIfError(error);
  return { ok: true };
}

export async function backtrackMixerState() {
  const admin = await getAdmin();
  const { error } = await admin.rpc("backtrack_performance_state");
  throwIfError(error);
  return { ok: true };
}

export async function startMixerPerformance(duration: number) {
  const admin = await getAdmin();
  const { data, error } = await admin.rpc("start_performance_countdown", {
    p_duration: duration,
  });
  throwIfError(error);

  const countdown = data?.[0];
  if (!countdown?.countdown_id) return { ok: true, startedImmediately: true };

  try {
    await startRun(
      performanceCountdown,
      { countdownId: countdown.countdown_id },
      { idempotencyKey: `performance-countdown:${countdown.countdown_id}` },
    );
  } catch (error) {
    console.error("Countdown workflow start failed", error);
    await admin.rpc("cancel_performance_countdown", {
      p_countdown_id: countdown.countdown_id,
    });
    throw new Error("Odpočet sa nepodarilo spustiť. Skúste to znova.");
  }

  return { ok: true, startedImmediately: false };
}

export async function cancelMixerCountdown(countdownId: string) {
  const admin = await getAdmin();
  const { error } = await admin.rpc("cancel_performance_countdown", {
    p_countdown_id: countdownId,
  });
  throwIfError(error);
  return { ok: true };
}

export async function raiseMixerProblem(code: ProblemCode) {
  const admin = await getAdmin();
  const preset = PROBLEM_PRESETS[code];
  const { error } = await admin.rpc("raise_technical_problem", {
    p_code: code,
    p_message: preset.message,
  });
  throwIfError(error);
  return { ok: true };
}

export async function resolveMixerProblem() {
  const admin = await getAdmin();
  const { error } = await admin.rpc("resolve_technical_problem");
  throwIfError(error);
  return { ok: true };
}

export async function reportControllerBlockerAlert() {
  const admin = await getAdmin();

  const readSnapshot = async () => {
    const { data, error } = await admin.rpc("get_performance_snapshot");
    throwIfError(error);
    return performanceSnapshotSchema.parse(data);
  };

  let snapshot = await readSnapshot();

  // Controller says "can't start": stop the countdown and go back to Príprava.
  if (snapshot.countdown_active && snapshot.countdown_id) {
    const { error: cancelError } = await admin.rpc("cancel_performance_countdown", {
      p_countdown_id: snapshot.countdown_id,
    });
    throwIfError(cancelError);

    snapshot = await readSnapshot();
    if (
      !snapshot.technical_problem_active &&
      snapshot.current_performance_state !== "PREPARING_NEXT_SONG"
    ) {
      const { error: stateError } = await admin.rpc("set_performance_state", {
        p_state: "PREPARING_NEXT_SONG",
      });
      throwIfError(stateError);
    }
  }

  const { error } = await admin.rpc("report_controller_blocker");
  throwIfError(error);
  return { ok: true };
}

export async function clearControllerBlockerAlert() {
  const admin = await getAdmin();
  const { error } = await admin.rpc("clear_controller_blocker", { p_actor: "controller" });
  throwIfError(error);
  return { ok: true };
}

export async function clearMixerControllerBlocker() {
  const admin = await getAdmin();
  const { error } = await admin.rpc("clear_controller_blocker", { p_actor: "mixer" });
  throwIfError(error);
  return { ok: true };
}

export async function getRecentEvents() {
  const admin = await getAdmin();
  const { data, error } = await admin
    .from("performance_events")
    .select("id, event_type, message, performance_state, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(8);
  throwIfError(error);
  return data ?? [];
}
