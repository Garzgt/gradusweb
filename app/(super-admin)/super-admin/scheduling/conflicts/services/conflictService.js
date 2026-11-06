import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getConflictsPageData() {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_locked, is_summer")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  if (!termId) {
    return { activeTerm: null, conflicts: [], resolvedCount: 0 };
  }

  const [unresolvedRes, resolvedCountRes] = await Promise.all([
    supabaseAdmin
      .from("schedule_conflicts")
      .select(`
        id, conflict_type, severity, description, metadata, is_resolved, created_at,
        schedule_entries!schedule_entry_id(
          id, day_of_week, start_time, end_time,
          sections!section_id(id, section_code, year_level),
          subjects!subject_id(id, subject_code, title),
          teachers!teacher_id(id, first_name, last_name),
          venues!venue_id(id, name)
        )
      `)
      .eq("term_id", termId)
      .eq("is_resolved", false)
      .order("severity")
      .order("created_at"),

    supabaseAdmin
      .from("schedule_conflicts")
      .select("*", { count: "exact", head: true })
      .eq("term_id", termId)
      .eq("is_resolved", true),
  ]);

  if (unresolvedRes.error) throw unresolvedRes.error;

  return {
    activeTerm,
    conflicts:     unresolvedRes.data ?? [],
    resolvedCount: resolvedCountRes.count ?? 0,
  };
}
