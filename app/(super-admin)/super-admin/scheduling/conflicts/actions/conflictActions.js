"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function resolveConflict(conflictId) {
  const { error } = await supabaseAdmin
    .from("schedule_conflicts")
    .update({ is_resolved: true, resolved_at: new Date().toISOString() })
    .eq("id", conflictId);

  if (error) throw error;
  return { ok: true };
}

export async function resolveAllByGroup(termId, severities) {
  const { error } = await supabaseAdmin
    .from("schedule_conflicts")
    .update({ is_resolved: true, resolved_at: new Date().toISOString() })
    .eq("term_id", termId)
    .eq("is_resolved", false)
    .in("severity", severities);

  if (error) throw error;
  return { ok: true };
}
