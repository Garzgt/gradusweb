"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { notifyAllStudents } from "../../../../../../lib/notifications";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";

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
//
// published_entry_count snapshots the live entry count at publish time —
// publishService.js compares it against the current count (plus the
// newest schedule_entries.updated_at vs published_at) to detect whether
// the schedule has drifted since the last publish, so the Publish page can
// offer "Republish" instead of a dead-end "already published" screen.
export async function publishSchedule(termId, entryCount) {
  const [{ data: existing, error: selectError }, { data: term, error: termError }] = await Promise.all([
    supabaseAdmin
      .from("schedule_publications")
      .select("id, status")
      .eq("term_id", termId)
      .is("program_id", null)
      .eq("version_no", 1)
      .maybeSingle(),
    supabaseAdmin
      .from("academic_terms")
      .select("school_year, semester, is_summer")
      .eq("id", termId)
      .single(),
  ]);

  if (selectError) throw selectError;
  if (termError) throw termError;

  const isRepublish = existing?.status === "published";
  const publishedAt = new Date().toISOString();

  const { error } = existing
    ? await supabaseAdmin
        .from("schedule_publications")
        .update({ status: "published", published_at: publishedAt, published_entry_count: entryCount })
        .eq("id", existing.id)
    : await supabaseAdmin
        .from("schedule_publications")
        .insert({
          term_id: termId,
          program_id: null,
          version_no: 1,
          status: "published",
          published_at: publishedAt,
          published_entry_count: entryCount,
        });

  if (error) throw error;

  const session = await getSession();
  await writeAuditLog(isRepublish ? "schedule_republished" : "schedule_published", {
    userId: session?.user?.id ?? null,
    metadata: {
      term_id: termId,
      school_year: term.school_year,
      semester: term.semester,
      is_summer: term.is_summer,
      entry_count: entryCount,
    },
  });

  const termLabel = `${term.school_year} · ${term.is_summer ? "Summer Term" : `Sem ${term.semester}`}`;
  await notifyAllStudents(
    isRepublish
      ? {
          title: "Class Schedule Updated",
          message: `The class schedule for ${termLabel} has changed. If you already built an advising plan, please review it again.`,
          metadata: { term_id: termId },
        }
      : {
          title: "Class Schedule Published",
          message: `The class schedule for ${termLabel} is now available. Open the app to view your classes.`,
          metadata: { term_id: termId },
        },
  );
}
