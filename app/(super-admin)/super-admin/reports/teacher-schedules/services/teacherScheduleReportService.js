import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getTermScheduleDisplayBounds, getGridHourlyView } from "../../../../../../lib/schedulingHours.js";

export async function getTeacherScheduleReportData() {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_locked, is_summer")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  const [teachersRes, entryCountRes, programsRes, displayBounds, gridHourlyView] = await Promise.all([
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

    // The real window to display — reconstructed from the whole term's
    // actual schedule_entries, not the live Generation Start/End Time
    // config (which can drift out of sync without a fresh regeneration)
    // and not any one teacher's own narrower range. See
    // getTermScheduleDisplayBounds's own comment.
    termId ? getTermScheduleDisplayBounds(termId) : Promise.resolve({ dayStartTime: "07:00", dayEndTime: "17:30" }),
    getGridHourlyView(),
  ]);

  return {
    activeTerm:   activeTerm ?? null,
    teachers:     teachersRes.data ?? [],
    totalEntries: entryCountRes.count ?? 0,
    programs:     programsRes.data ?? [],
    dayEndTime:   displayBounds.dayEndTime,
    dayStartTime: displayBounds.dayStartTime,
    gridHourlyView,
  };
}
