"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

// Publishing makes the schedule visible/final — it does NOT lock the term.
// Locking is a separate control (Academic Terms page) that closes grading
// for teachers; coupling it to schedule publication meant every publish
// silently cut off grade entry, which was never the intent of this button.
export async function publishSchedule(termId) {
  const { error } = await supabaseAdmin
    .from("schedule_publications")
    .insert({ term_id: termId, status: "published", published_at: new Date().toISOString() });

  if (error) throw error;
}
