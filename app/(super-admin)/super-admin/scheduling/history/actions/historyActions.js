"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function rollbackSchedule(termId) {
  const { error } = await supabaseAdmin
    .from("academic_terms")
    .update({ is_locked: false })
    .eq("id", termId);

  if (error) throw error;
}

export async function deleteAllGenerationLogs(termId) {
  const { error } = await supabaseAdmin
    .from("schedule_generation_logs")
    .delete()
    .eq("term_id", termId);

  if (error) throw error;
}
