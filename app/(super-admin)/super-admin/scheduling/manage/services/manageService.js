import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getDayEndTime, getGenerationDayStartTime, getGenerationDayEndTime, getTermScheduleDisplayBounds, getGridHourlyView } from "../../../../../../lib/schedulingHours.js";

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

  const [programsRes, sectionsRes, entryCountRes, conflictCountRes, dayEndTime, dayStartTime, generationEndTime, displayBounds, gridHourlyView] = await Promise.all([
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
    // Day end time's own real floor — see updateDayEndTime's "can't shrink
    // below generation_end_time" guard in lib/schedulingHours.js. Fetched
    // here too so the "Day ends at" dropdown can list only options the
    // server will actually accept, instead of offering one it would reject.
    getGenerationDayEndTime(),
    termId ? getTermScheduleDisplayBounds(termId) : Promise.resolve({ dayStartTime: "07:00", dayEndTime: "17:30" }),
    getGridHourlyView(),
  ]);

  return {
    activeTerm:     activeTerm ?? null,
    programs:       programsRes.data ?? [],
    sections:       sectionsRes.data ?? [],
    totalEntries:   entryCountRes.count ?? 0,
    totalConflicts: conflictCountRes.count ?? 0,
    dayEndTime,
    dayStartTime,
    generationEndTime,
    // The actual window to DISPLAY — reconstructed from the whole term's
    // real schedule_entries, not the live config and not any one
    // section's own narrower range. See getTermScheduleDisplayBounds's
    // own comment. dayEndTime/dayStartTime above stay the live POLICY
    // values, used for Manage's drag/drop/resize legality checks — these
    // two are separate and both needed.
    displayDayStartTime: displayBounds.dayStartTime,
    displayDayEndTime:   displayBounds.dayEndTime,
    // Manage-only grid display toggle (lib/timeGrid.js's buildHourLabel) —
    // purely visual, never affects row math/positioning/drag-drop.
    gridHourlyView,
  };
}
