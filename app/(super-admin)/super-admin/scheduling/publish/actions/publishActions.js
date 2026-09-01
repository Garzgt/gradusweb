"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

// Publishing makes the schedule visible/final — it does NOT lock the term.
// Locking is a separate control (Academic Terms page) that closes grading
// for teachers; coupling it to schedule publication meant every publish
// silently cut off grade entry, which was never the intent of this button.
//
// schedule_publications has a unique constraint on (term_id, program_id,
// version_no), and unpublishing (historyActions.rollbackSchedule) only
// flips an existing row's status back to "draft" rather than deleting it
// — so a second publish after an unpublish must UPDATE that same row, not
// blindly INSERT, or it collides with the constraint and 500s.
export async function publishSchedule(termId) {
  const { data: existing, error: selectError } = await supabaseAdmin
    .from("schedule_publications")
    .select("id")
    .eq("term_id", termId)
    .is("program_id", null)
    .eq("version_no", 1)
    .maybeSingle();

  if (selectError) throw selectError;

  const { error } = existing
    ? await supabaseAdmin
        .from("schedule_publications")
        .update({ status: "published", published_at: new Date().toISOString() })
        .eq("id", existing.id)
    : await supabaseAdmin
        .from("schedule_publications")
        .insert({ term_id: termId, program_id: null, version_no: 1, status: "published", published_at: new Date().toISOString() });

  if (error) throw error;
}
