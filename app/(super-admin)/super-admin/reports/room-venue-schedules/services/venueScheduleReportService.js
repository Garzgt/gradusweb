import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getDayEndTime, getGenerationDayStartTime } from "../../../../../../lib/schedulingHours.js";

export async function getVenueScheduleReportData() {
  const { data: activeTerm, error: termError } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_locked, is_summer")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();

  if (termError) throw termError;

  const termId = activeTerm?.id ?? null;

  const [venuesRes, entryCountRes, dayEndTime, dayStartTime] = await Promise.all([
    supabaseAdmin
      .from("venues")
      .select("id, name, venue_type, venue_subtype, is_active")
      .eq("is_active", true)
      .order("name", { ascending: true }),

    termId
      ? supabaseAdmin
          .from("schedule_entries")
          .select("*", { count: "exact", head: true })
          .eq("term_id", termId)
      : Promise.resolve({ count: 0, error: null }),

    getDayEndTime(),
    getGenerationDayStartTime(),
  ]);

  return {
    activeTerm:   activeTerm ?? null,
    venues:       venuesRes.data ?? [],
    totalEntries: entryCountRes.count ?? 0,
    dayEndTime,
    dayStartTime,
  };
}
