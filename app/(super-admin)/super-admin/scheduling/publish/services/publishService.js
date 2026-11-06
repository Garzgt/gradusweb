import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getPublishPageData() {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_locked, is_summer")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  if (!termId) return { activeTerm: null, stats: null, alreadyPublished: false, isStale: false };

  const [entriesRes, sectionsRes, teacherRowsRes, hardRes, allConflictsRes, publicationRes, latestEntryRes] = await Promise.all([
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
      .select("id, published_at, published_entry_count")
      .eq("term_id", termId)
      .eq("status", "published")
      .limit(1)
      .maybeSingle(),

    // Newest edit timestamp across the term's entries — compared against
    // the publication's published_at below to detect drift since publish.
    supabaseAdmin
      .from("schedule_entries")
      .select("updated_at")
      .eq("term_id", termId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const uniqueTeachers = new Set((teacherRowsRes.data ?? []).map((r) => r.teacher_id)).size;
  const entryCount = entriesRes.count ?? 0;
  const publication = publicationRes.data;

  // Stale = schedule changed since the last publish. Two independent signals,
  // since no single one covers every edit path in Manage: a count mismatch
  // catches deletions (the one edit that leaves no newer timestamp on any
  // surviving row), and a newer updated_at catches moves/inserts/regeneration.
  const latestUpdatedAt = latestEntryRes.data?.updated_at ?? null;
  const isStale = !!publication && (
    (publication.published_entry_count != null && entryCount !== publication.published_entry_count) ||
    (!!latestUpdatedAt && !!publication.published_at && new Date(latestUpdatedAt) > new Date(publication.published_at))
  );

  return {
    activeTerm,
    stats: {
      entryCount,
      sectionCount:       sectionsRes.count  ?? 0,
      teacherCount:       uniqueTeachers,
      hardConflictCount:  hardRes.count      ?? 0,
      totalConflictCount: allConflictsRes.count ?? 0,
    },
    alreadyPublished: !!publication,
    isStale,
  };
}
