import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getTermScheduleDisplayBounds, getGridHourlyView } from "../../../../../../lib/schedulingHours.js";

export async function getSectionScheduleReportData() {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_locked, is_summer")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  const [programsRes, sectionsRes, entryCountRes, displayBounds, gridHourlyView] = await Promise.all([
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

    // The real window to display — reconstructed from the whole term's
    // actual schedule_entries, not the live Generation Start/End Time
    // config and not any one section's own narrower range. See
    // getTermScheduleDisplayBounds's own comment.
    termId ? getTermScheduleDisplayBounds(termId) : Promise.resolve({ dayStartTime: "07:00", dayEndTime: "17:30" }),
    getGridHourlyView(),
  ]);

  return {
    activeTerm:   activeTerm ?? null,
    programs:     programsRes.data ?? [],
    sections:     sectionsRes.data ?? [],
    totalEntries: entryCountRes.count ?? 0,
    dayEndTime:   displayBounds.dayEndTime,
    dayStartTime: displayBounds.dayStartTime,
    gridHourlyView,
  };
}
