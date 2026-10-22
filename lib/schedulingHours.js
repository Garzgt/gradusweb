// Server-only data access for two related but independent admin-configurable
// settings, both on the single scheduling_day_settings row:
//   - day_end_time: Manage's own grid/reports/exports window (lib/timeGrid.js
//     feeds off this). Never affects the auto-generation engine on its own.
//   - generation_end_time: the actual boundary lib/scheduling/engine.js is
//     allowed to place classes within (see runScheduleGeneration's
//     scheduleEnd parameter) — this is the one new-this-feature value that
//     really does reach the generator.
// The two are related in exactly one direction: generation_end_time is a
// live floor under day_end_time (enforced by both this file's
// updateGenerationDayEndTime/updateDayEndTime and a DB CHECK constraint,
// day_end_time >= generation_end_time, so the invariant holds even if
// application code ever forgets it). Raising generation pulls Manage's
// floor up to match; Manage can still go higher on its own, but can never
// go lower than whatever generation is currently configured to use.
import { supabaseAdmin } from "./supabaseAdmin";

export const DEFAULT_DAY_END_TIME = "17:30";
export const MIN_DAY_END_TIME     = "17:30"; // the original baseline — can't shrink below what already works everywhere
export const MAX_DAY_END_TIME     = "21:00"; // sane ceiling against runaway clicking

export const DEFAULT_GENERATION_END_TIME = "17:30";
export const MIN_GENERATION_END_TIME     = "17:30";
export const MAX_GENERATION_END_TIME     = "21:00";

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

  // Can't shrink below the configured generation end time either —
  // generation may place classes anywhere up to that bound even if none
  // currently do, so Manage's own window must always stay at least that
  // tall. Checked ahead of the "any already-placed entry overflows" guard
  // below since this is the more specific, more informative reason when
  // it applies (a DB CHECK constraint also enforces this invariant
  // directly, but failing here first gives a real message instead of a
  // raw constraint-violation error).
  const generationEndTime = await getGenerationDayEndTime();
  if (newEndTime < generationEndTime) {
    return {
      success: false,
      message: `Can't shrink below ${fmt12(generationEndTime)} — generation is configured to schedule classes up to this time. Lower the Generation End Time in Setup first.`,
    };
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

export async function getGenerationDayEndTime() {
  const { data, error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("generation_end_time")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.generation_end_time ? normalize(data.generation_end_time) : DEFAULT_GENERATION_END_TIME;
}

export async function updateGenerationDayEndTime(newEndTime) {
  if (newEndTime < MIN_GENERATION_END_TIME || newEndTime > MAX_GENERATION_END_TIME) {
    return { success: false, message: `Generation end time must be between ${MIN_GENERATION_END_TIME} and ${MAX_GENERATION_END_TIME}.` };
  }

  // Same shrink guard as updateDayEndTime, same reasoning: refuse if ANY
  // existing class (manual or generated — replace_section/
  // generate_unscheduled regeneration modes leave manual rows standing,
  // so filtering to generator-placed-only would miss a real conflict)
  // already ends past the proposed new bound.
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
    .select("id, day_end_time")
    .limit(1)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  if (!existing) {
    // Defensive only — the day-end-time feature's hand-off migration seeds
    // one row, and this feature's own migration adds this column to it, so
    // this shouldn't normally run.
    const { error } = await supabaseAdmin
      .from("scheduling_day_settings")
      .insert({ generation_end_time: newEndTime, day_end_time: newEndTime });
    if (error) return { success: false, message: error.message };
    return { success: true, dayEndTime: newEndTime };
  }

  // Raising generation pulls Manage's own end time up to match if it's
  // currently lower — generation may now place classes up to this point,
  // so Manage's window has to be at least that tall to ever show them.
  // Lowering generation never pulls Manage back down; it may legitimately
  // already sit higher for unrelated reasons, and the DB CHECK constraint
  // (day_end_time >= generation_end_time) only requires day_end_time stay
  // at or above the new, smaller value, which it already does.
  const currentDayEndTime = normalize(existing.day_end_time) ?? DEFAULT_DAY_END_TIME;
  const nextDayEndTime = newEndTime > currentDayEndTime ? newEndTime : currentDayEndTime;

  const { error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .update({
      generation_end_time: newEndTime,
      day_end_time:        nextDayEndTime,
      updated_at:          new Date().toISOString(),
    })
    .eq("id", existing.id);
  if (error) return { success: false, message: error.message };

  return { success: true, dayEndTime: nextDayEndTime };
}
