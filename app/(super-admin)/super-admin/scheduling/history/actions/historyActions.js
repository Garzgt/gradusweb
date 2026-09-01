"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

// Reverts the term's schedule_publications row(s) back to draft — this is
// the real "unpublish," independent of academic_terms.is_locked (which is
// now a separate, teacher-grading-facing control owned by Academic Terms).
export async function rollbackSchedule(termId) {
  const { error } = await supabaseAdmin
    .from("schedule_publications")
    .update({ status: "draft" })
    .eq("term_id", termId)
    .eq("status", "published");

  if (error) throw error;
}

export async function deleteAllGenerationLogs(termId) {
  const { error } = await supabaseAdmin
    .from("schedule_generation_logs")
    .delete()
    .eq("term_id", termId);

  if (error) throw error;
}
