import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getDayEndTime, getGenerationDayStartTime } from "../../../../../../lib/schedulingHours.js";

export async function getTeacherScheduleReportData() {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_locked, is_summer")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  const [teachersRes, entryCountRes, programsRes, dayEndTime, dayStartTime] = await Promise.all([
    supabaseAdmin
      .from("teachers")
      .select("id, first_name, last_name, employee_no, employment_type, department_tags, is_active")
      .eq("is_active", true)
      .order("last_name", { ascending: true }),

    termId
      ? supabaseAdmin
          .from("schedule_entries")
          .select("*", { count: "exact", head: true })
          .eq("term_id", termId)
      : Promise.resolve({ count: 0, error: null }),

    supabaseAdmin
      .from("programs")
      .select("id, code, name")
      .order("code", { ascending: true }),

    getDayEndTime(),
    getGenerationDayStartTime(),
  ]);

  return {
    activeTerm:   activeTerm ?? null,
    teachers:     teachersRes.data ?? [],
    totalEntries: entryCountRes.count ?? 0,
    programs:     programsRes.data ?? [],
    dayEndTime,
    dayStartTime,
  };
}
