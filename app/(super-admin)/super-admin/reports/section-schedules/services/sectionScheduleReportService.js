import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getSectionScheduleReportData() {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_locked")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  const [programsRes, sectionsRes, entryCountRes] = await Promise.all([
    supabaseAdmin
      .from("programs")
      .select("id, code, name")
      .order("code"),

    termId
      ? supabaseAdmin
          .from("sections")
          .select("id, section_code, year_level, semester, saturday_blocked, capacity, enrolled_count, programs(id, code, name)")
          .eq("term_id", termId)
          .eq("is_active", true)
          .order("section_code")
      : Promise.resolve({ data: [], error: null }),

    termId
      ? supabaseAdmin
          .from("schedule_entries")
          .select("*", { count: "exact", head: true })
          .eq("term_id", termId)
      : Promise.resolve({ count: 0, error: null }),
  ]);

  return {
    activeTerm:   activeTerm ?? null,
    programs:     programsRes.data ?? [],
    sections:     sectionsRes.data ?? [],
    totalEntries: entryCountRes.count ?? 0,
  };
}
