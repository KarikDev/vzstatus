import { startRun } from "@lovable.dev/workflows-sdk";
import type { PerformanceState, ProblemCode } from "./performance-shared";
import { PROBLEM_PRESETS } from "./performance-shared";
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

export async function startMixerDisplayTest() {
  const admin = await getAdmin();
  const { error } = await admin.rpc("start_display_test");
  throwIfError(error);
  return { ok: true };
}

export async function setActiveCue(cue: string, actor: "MIXER" | "CONTROLLER") {
  const admin = await getAdmin();
  const { error } = await admin.rpc("set_active_cue", { p_cue: cue, p_actor: actor });
  throwIfError(error);
  return { ok: true };
}
export async function updateCueListItems(items: string[]) {
  const admin = await getAdmin();
  const { error } = await admin.rpc("update_cue_list", { p_items: items });
  throwIfError(error);
  return { ok: true };
}
export async function toggleCueListState(enabled: boolean) {
  const admin = await getAdmin();
  const { error } = await admin.rpc("toggle_cue_list_enabled", { p_enabled: enabled });
  throwIfError(error);
  return { ok: true };
}

export type VolumeRequest = "MIC_UP" | "MIC_DOWN" | "MUSIC_UP" | "MUSIC_DOWN";

const VOLUME_REQUEST_LABELS: Record<VolumeRequest, string> = {
  MIC_UP: "Zvýšiť hlasitosť mikrofónu",
  MIC_DOWN: "Znížiť hlasitosť mikrofónu",
  MUSIC_UP: "Zvýšiť hlasitosť hudby",
  MUSIC_DOWN: "Znížiť hlasitosť hudby",
};

export async function createVolumeRequest(request: VolumeRequest) {
  const admin = await getAdmin();
  const { error } = await admin.from("performance_events").insert({
    event_type: `VOLUME_REQUEST_${request}`,
    message: `Controller žiada: ${VOLUME_REQUEST_LABELS[request]}.`,
  });
  throwIfError(error);
  return { ok: true };
}

export async function acknowledgeVolumeRequest(requestEventId: number) {
  const admin = await getAdmin();
  const { data: request, error: readError } = await admin
    .from("performance_events")
    .select("id, event_type, message")
    .eq("id", requestEventId)
    .maybeSingle();
  throwIfError(readError);
  if (!request || !request.event_type.startsWith("VOLUME_REQUEST_")) {
    throw new Error("Požiadavka už neexistuje alebo bola vybavená.");
  }

  const { error: ackError } = await admin.from("performance_events").insert({
    event_type: request.event_type.replace("VOLUME_REQUEST_", "VOLUME_REQUEST_ACKNOWLEDGED_"),
    message: `Mixer splnil požiadavku #${requestEventId}.`,
  });
  throwIfError(ackError);

  const { error: deleteError } = await admin
    .from("performance_events")
    .delete()
    .eq("id", requestEventId);
  throwIfError(deleteError);
  return { ok: true };
}
