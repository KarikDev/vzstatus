async function getAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function readCountdownForWorkflow(countdownId: string) {
  const admin = await getAdmin();
  const { data, error } = await admin
    .from("performance_state")
    .select("countdown_active, countdown_ends_at")
    .eq("id", "live")
    .eq("countdown_id", countdownId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.countdown_active || !data.countdown_ends_at) return null;
  return data.countdown_ends_at;
}

export async function completeCountdownForWorkflow(countdownId: string) {
  const admin = await getAdmin();
  const { data, error } = await admin.rpc("complete_performance_countdown", {
    p_countdown_id: countdownId,
  });
  if (error) throw new Error(error.message);
  return data === true;
}
