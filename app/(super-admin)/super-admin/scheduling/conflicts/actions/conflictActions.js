"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";

async function logConflictEvent(event, metadata) {
  const session = await getSession();
  await writeAuditLog(event, { userId: session?.user?.id ?? null, metadata });
}

export async function resolveConflict(conflictId) {
  // Fetched up front purely for the audit log — same row, just read before
  // the write instead of after, since an update().select() would work too
  // but this keeps the shape identical to every other fetch-then-mutate
  // pattern already used across this app's actions.
  const { data: conflict } = await supabaseAdmin
    .from("schedule_conflicts")
    .select("conflict_type, severity, description")
    .eq("id", conflictId)
    .maybeSingle();

  const { error } = await supabaseAdmin
    .from("schedule_conflicts")
    .update({ is_resolved: true, resolved_at: new Date().toISOString() })
    .eq("id", conflictId);

  if (error) throw error;

  await logConflictEvent("schedule_conflict_resolved", {
    conflict_id: conflictId,
    conflict_type: conflict?.conflict_type,
    description: conflict?.description,
  });

  return { ok: true };
}

export async function resolveAllByGroup(termId, severities) {
  // .select() so the audit log reports how many rows this actually touched,
  // not just "the admin clicked the button" — a group with nothing left
  // unresolved would otherwise log a misleadingly identical event.
  const { data, error } = await supabaseAdmin
    .from("schedule_conflicts")
    .update({ is_resolved: true, resolved_at: new Date().toISOString() })
    .eq("term_id", termId)
    .eq("is_resolved", false)
    .in("severity", severities)
    .select("id");

  if (error) throw error;

  if (data?.length) {
    await logConflictEvent("schedule_conflicts_bulk_resolved", {
      term_id: termId,
      severities,
      resolved_count: data.length,
    });
  }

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
  const { data, error } = await supabaseAdmin
    .from("schedule_entries")
    .update({ [column]: true })
    .eq("id", entryId)
    .select("subjects!subject_id(subject_code), sections!section_id(section_code)")
    .single();

  if (error) throw error;

  await logConflictEvent("scheduling_exception_approved", {
    entry_id: entryId,
    reason,
    subject_code: data?.subjects?.subject_code,
    section_code: data?.sections?.section_code,
  });

  return { ok: true };
}

// Rejecting removes the placement entirely — the class goes back to
// unscheduled, same as if the engine had never placed it, so the admin can
// place it by hand in Manage (or leave it unscheduled) instead. Same action
// regardless of which rule it broke, so no reason parameter needed here.
export async function rejectSchedulingException(entryId) {
  // Fetched up front since there is nothing left to read back once the
  // entry row itself is deleted below.
  const { data: entry } = await supabaseAdmin
    .from("schedule_entries")
    .select("subjects!subject_id(subject_code), sections!section_id(section_code)")
    .eq("id", entryId)
    .maybeSingle();

  const { error } = await supabaseAdmin
    .from("schedule_entries")
    .delete()
    .eq("id", entryId);

  if (error) throw error;

  await logConflictEvent("scheduling_exception_rejected", {
    entry_id: entryId,
    subject_code: entry?.subjects?.subject_code,
    section_code: entry?.sections?.section_code,
  });

  return { ok: true };
}
