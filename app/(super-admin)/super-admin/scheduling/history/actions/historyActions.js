"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";

async function logHistoryEvent(event, metadata) {
  const session = await getSession();
  await writeAuditLog(event, { userId: session?.user?.id ?? null, metadata });
}

// Reverts the term's schedule_publications row(s) back to draft — this is
// the real "unpublish," independent of academic_terms.is_locked (which is
// now a separate, teacher-grading-facing control owned by Academic Terms).
export async function rollbackSchedule(termId) {
  // .select() so a no-op (nothing was actually published) is distinguishable
  // from a real rollback — only the latter is logged.
  const { data, error } = await supabaseAdmin
    .from("schedule_publications")
    .update({ status: "draft" })
    .eq("term_id", termId)
    .eq("status", "published")
    .select("id");

  if (error) throw error;

  if (data?.length) {
    const { data: term } = await supabaseAdmin
      .from("academic_terms")
      .select("school_year, semester, is_summer")
      .eq("id", termId)
      .maybeSingle();
    await logHistoryEvent("schedule_unpublished", {
      term_id: termId,
      school_year: term?.school_year,
      semester: term?.semester,
      is_summer: term?.is_summer,
    });
  }
}

export async function deleteAllGenerationLogs(termId) {
  // .select() so the audit log reports how many rows were actually cleared.
  const { data, error } = await supabaseAdmin
    .from("schedule_generation_logs")
    .delete()
    .eq("term_id", termId)
    .select("id");

  if (error) throw error;

  if (data?.length) {
    await logHistoryEvent("schedule_generation_logs_cleared", {
      term_id: termId,
      deleted_count: data.length,
    });
  }
}
