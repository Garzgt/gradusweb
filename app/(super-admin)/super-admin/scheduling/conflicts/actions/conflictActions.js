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

// Scheduling exceptions — a class the engine could only place by relaxing
// Early In, Early Out or Break Override for one opted-in teacher.
// Approving just signs off on the placement already live on the schedule;
// nothing about the entry changes. The approved column depends on which
// rule the entry broke, so the caller passes `reason` ("early_cutoff" |
// "break_overlap") rather than this function guessing from the row.
export async function approveSchedulingException(entryId, reason) {
  const column = reason === "break_overlap" ? "break_overlap_approved" : "early_cutoff_approved";
  const { error } = await supabaseAdmin
    .from("schedule_entries")
    .update({ [column]: true })
    .eq("id", entryId);

  if (error) throw error;
  return { ok: true };
}

// Rejecting removes the placement entirely — the class goes back to
// unscheduled, same as if the engine had never placed it, so the admin can
// place it by hand in Manage (or leave it unscheduled) instead. Same action
// regardless of which rule it broke, so no reason parameter needed here.
export async function rejectSchedulingException(entryId) {
  const { error } = await supabaseAdmin
    .from("schedule_entries")
    .delete()
    .eq("id", entryId);

  if (error) throw error;
  return { ok: true };
}
