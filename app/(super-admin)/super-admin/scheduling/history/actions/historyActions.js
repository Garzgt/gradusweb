"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function rollbackSchedule(termId) {
  const { error } = await supabaseAdmin
    .from("academic_terms")
    .update({ is_locked: false })
    .eq("id", termId);

  if (error) throw error;
}
