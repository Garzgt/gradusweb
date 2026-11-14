import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

// Weekly Class Days caps, scoped per academic term — each semester keeps its
// own independent configuration instead of sharing one global value.

export async function getWeeklyClassDayCaps(termId) {
  if (!termId) return {};

  const { data, error } = await supabaseAdmin
    .from("section_day_cap_rules")
    .select("program_id, year_level, max_days_per_week")
    .eq("term_id", termId);
  // Degrade to "no custom rules" rather than breaking the whole Setup page —
  // most likely cause is the table not existing yet (before its migration
  // has been run), which should behave the same as "nothing configured".
  if (error) {
    console.error("getWeeklyClassDayCaps failed:", error.message);
    return {};
  }

  const weeklyDays = {};
  for (const row of data ?? []) {
    if (!weeklyDays[row.program_id]) weeklyDays[row.program_id] = {};
    weeklyDays[row.program_id][row.year_level] = row.max_days_per_week;
  }
  return weeklyDays;
}

// Single-row lookup for one program+year — used by sections/actions/
// sectionActions.js's server-side check that a section's blocked_days count
// doesn't exceed what this program+year's own weekly class days target
// allows (6 - target). Deliberately a targeted query rather than reusing
// getWeeklyClassDayCaps above and picking one cell out of the whole term's
// map, since this runs on every section create/update.
export async function getWeeklyClassDayCapForProgramYear(termId, programId, yearLevel) {
  if (!termId || !programId || !yearLevel) return null;
  const { data, error } = await supabaseAdmin
    .from("section_day_cap_rules")
    .select("max_days_per_week")
    .eq("term_id", termId)
    .eq("program_id", programId)
    .eq("year_level", yearLevel)
    .maybeSingle();
  if (error) {
    console.error("getWeeklyClassDayCapForProgramYear failed:", error.message);
    return null;
  }
  return data?.max_days_per_week ?? null;
}

// Replaces this term's entire set of rules with whatever's currently in
// weeklyDays ({ [programId]: { [year]: maxDays } }) — a year with no entry
// (cleared by the admin) simply has no row, matching "blank = no restriction".
export async function saveWeeklyClassDayCaps(termId, weeklyDays) {
  if (!termId) return { success: false, message: "No active term." };

  const rows = [];
  for (const [programId, yearMap] of Object.entries(weeklyDays || {})) {
    if (!programId) continue;
    for (const [year, days] of Object.entries(yearMap || {})) {
      const yearLevel = Number(year);
      const maxDays = Number(days);
      if (!Number.isFinite(yearLevel) || !Number.isFinite(maxDays)) continue;
      if (maxDays < 1 || maxDays > 6) continue;
      rows.push({
        term_id: termId,
        program_id: programId,
        year_level: yearLevel,
        max_days_per_week: maxDays,
        updated_at: new Date().toISOString(),
      });
    }
  }

  const { error: deleteError } = await supabaseAdmin
    .from("section_day_cap_rules")
    .delete()
    .eq("term_id", termId);
  if (deleteError) return { success: false, message: deleteError.message };

  if (rows.length === 0) return { success: true };

  const { error: insertError } = await supabaseAdmin
    .from("section_day_cap_rules")
    .insert(rows);
  if (insertError) return { success: false, message: insertError.message };

  return { success: true };
}
