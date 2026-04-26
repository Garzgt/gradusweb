"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function publishSchedule(termId) {
  const { error } = await supabaseAdmin
    .from("academic_terms")
    .update({ is_locked: true })
    .eq("id", termId);

  if (error) throw error;
}
