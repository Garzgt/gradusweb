// Server-only data access for the admin-configurable Manage day-end-time
// (see lib/timeGrid.js for the pure row/time math this value feeds into).
// Deliberately separate from lib/scheduling/ — this never affects the
// auto-generation engine, only Manage's own grid, reports, and exports.
import { supabaseAdmin } from "./supabaseAdmin";

export const DEFAULT_DAY_END_TIME = "17:30";
export const MIN_DAY_END_TIME     = "17:30"; // the original baseline — can't shrink below what already works everywhere
export const MAX_DAY_END_TIME     = "21:00"; // sane ceiling against runaway clicking

// Postgres `time` columns round-trip as "HH:MM:SS" — normalize to "HH:MM"
// to match how every other time value in this app is represented.
function normalize(t) {
  return typeof t === "string" ? t.slice(0, 5) : t;
}

const DAY_NAMES = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]; // day_of_week 1-6

function fmt12(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export async function getDayEndTime() {
  const { data, error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("day_end_time")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.day_end_time ? normalize(data.day_end_time) : DEFAULT_DAY_END_TIME;
}

export async function updateDayEndTime(newEndTime) {
  if (newEndTime < MIN_DAY_END_TIME || newEndTime > MAX_DAY_END_TIME) {
    return { success: false, message: `Day end time must be between ${MIN_DAY_END_TIME} and ${MAX_DAY_END_TIME}.` };
  }

  // day_end_time is global — shared by every term's Manage grid, reports and
  // exports (lib/timeGrid.js) — so shrinking it must be blocked outright if
  // ANY term still has a class ending past the new bound. Letting it through
  // would leave that class rendering as a broken, detached row in Manage and
  // the report pages, while silently vanishing from the PDF/Excel exports
  // (their own out-of-bounds guards just skip it) — never do either silently.
  const { data: overflowing, error: overflowErr } = await supabaseAdmin
    .from("schedule_entries")
    .select("end_time, day_of_week, subjects!subject_id(subject_code), sections!section_id(section_code)")
    .gt("end_time", newEndTime)
    .order("end_time", { ascending: false })
    .limit(6);
  if (overflowErr) throw overflowErr;

  if (overflowing && overflowing.length > 0) {
    const names = overflowing.slice(0, 3).map((e) =>
      `${e.subjects?.subject_code ?? "a class"} (${e.sections?.section_code ?? "—"}, ${DAY_NAMES[e.day_of_week] ?? "?"})`
    );
    const extra = overflowing.length > 3 ? ` and ${overflowing.length - 3} more` : "";
    return {
      success: false,
      message: `Can't shrink to ${fmt12(newEndTime)} — ${names.join(", ")}${extra} still run later. Move or remove them first.`,
    };
  }

  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  if (existing) {
    const { error } = await supabaseAdmin
      .from("scheduling_day_settings")
      .update({ day_end_time: newEndTime, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
    if (error) return { success: false, message: error.message };
  } else {
    // Defensive only — the hand-off migration seeds one row, so this
    // shouldn't normally run.
    const { error } = await supabaseAdmin
      .from("scheduling_day_settings")
      .insert({ day_end_time: newEndTime });
    if (error) return { success: false, message: error.message };
  }

  return { success: true };
}
