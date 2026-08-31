import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getPublishPageData() {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_locked")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  if (!termId) return { activeTerm: null, stats: null, alreadyPublished: false };

  const [entriesRes, sectionsRes, teacherRowsRes, hardRes, allConflictsRes, publicationRes] = await Promise.all([
    supabaseAdmin
      .from("schedule_entries")
      .select("*", { count: "exact", head: true })
      .eq("term_id", termId),

    supabaseAdmin
      .from("sections")
      .select("*", { count: "exact", head: true })
      .eq("term_id", termId)
      .eq("is_active", true),

    supabaseAdmin
      .from("schedule_entries")
      .select("teacher_id")
      .eq("term_id", termId)
      .not("teacher_id", "is", null),

    supabaseAdmin
      .from("schedule_conflicts")
      .select("*", { count: "exact", head: true })
      .eq("term_id", termId)
      .eq("is_resolved", false)
      .lte("severity", 2),

    supabaseAdmin
      .from("schedule_conflicts")
      .select("*", { count: "exact", head: true })
      .eq("term_id", termId)
      .eq("is_resolved", false),

    // Publishing no longer locks the term (locking is a separate, teacher
    // -grading-facing control on Academic Terms) — "already published" now
    // reflects a real schedule_publications row instead of is_locked.
    supabaseAdmin
      .from("schedule_publications")
      .select("id")
      .eq("term_id", termId)
      .eq("status", "published")
      .limit(1)
      .maybeSingle(),
  ]);

  const uniqueTeachers = new Set((teacherRowsRes.data ?? []).map((r) => r.teacher_id)).size;

  return {
    activeTerm,
    stats: {
      entryCount:         entriesRes.count   ?? 0,
      sectionCount:       sectionsRes.count  ?? 0,
      teacherCount:       uniqueTeachers,
      hardConflictCount:  hardRes.count      ?? 0,
      totalConflictCount: allConflictsRes.count ?? 0,
    },
    alreadyPublished: !!publicationRes.data,
  };
}
