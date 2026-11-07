import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getDayEndTime, getGenerationDayStartTime } from "../../../../../../lib/schedulingHours.js";

export const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };

export async function getManagePageData() {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_locked, is_summer")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  const [programsRes, sectionsRes, entryCountRes, conflictCountRes, dayEndTime, dayStartTime] = await Promise.all([
    supabaseAdmin
      .from("programs")
      .select("id, code, name")
      .order("code"),

    termId
      ? supabaseAdmin
          .from("sections")
          .select("id, section_code, year_level, semester, blocked_days, programs(id, code, name)")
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

    termId
      ? supabaseAdmin
          .from("schedule_conflicts")
          .select("*", { count: "exact", head: true })
          .eq("term_id", termId)
          .eq("is_resolved", false)
      : Promise.resolve({ count: 0, error: null }),

    getDayEndTime(),
    getGenerationDayStartTime(),
  ]);

  return {
    activeTerm:     activeTerm ?? null,
    programs:       programsRes.data ?? [],
    sections:       sectionsRes.data ?? [],
    totalEntries:   entryCountRes.count ?? 0,
    totalConflicts: conflictCountRes.count ?? 0,
    dayEndTime,
    dayStartTime,
  };
}
