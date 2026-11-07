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

// Early Start/Early End exceptions — approving just signs off on the
// placement already live on the schedule; nothing about the entry changes.
export async function approveEarlyCutoffException(entryId) {
  const { error } = await supabaseAdmin
    .from("schedule_entries")
    .update({ early_cutoff_approved: true })
    .eq("id", entryId);

  if (error) throw error;
  return { ok: true };
}

// Rejecting removes the placement entirely — the class goes back to
// unscheduled, same as if the engine had never placed it, so the admin can
// place it by hand in Manage (or leave it unscheduled) instead.
export async function rejectEarlyCutoffException(entryId) {
  const { error } = await supabaseAdmin
    .from("schedule_entries")
    .delete()
    .eq("id", entryId);

  if (error) throw error;
  return { ok: true };
}
