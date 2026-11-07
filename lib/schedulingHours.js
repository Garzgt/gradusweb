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
export const MAX_GENERATION_END_TIME     = "20:30"; // absolute ceiling; the floor is dynamic — see updateGenerationDayEndTime

export const DEFAULT_GENERATION_START_TIME = "07:00";
export const MIN_GENERATION_START_TIME     = "06:00";
export const MAX_GENERATION_START_TIME     = "08:30"; // chosen so the latest possible start (08:30) + the 10.5h gap (19:00) still fits under MAX_GENERATION_END_TIME (20:30)
export const MIN_GENERATION_GAP_MINUTES    = 630; // 10 hours 30 minutes, enforced both directions

export const DEFAULT_EARLY_DAY_CUTOFF_TIME = "15:00";
export const MIN_EARLY_DAY_CUTOFF_TIME     = "10:00"; // no fixed MAX — the real ceiling is always the current generation_end_time

// Postgres `time` columns round-trip as "HH:MM:SS" — normalize to "HH:MM"
// to match how every other time value in this app is represented.
function normalize(t) {
  return typeof t === "string" ? t.slice(0, 5) : t;
}

function toMinutes(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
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
  // exports (lib/timeGrid.js) — so shrinking it must be blocked if the
  // ACTIVE term still has a class ending past the new bound. Letting it
  // through would leave that class rendering as a broken, detached row in
  // Manage and the report pages, while silently vanishing from the
  // PDF/Excel exports (their own out-of-bounds guards just skip it) —
  // never do either silently.
  //
  // Scoped to the active term only, not every term in the database —
  // deliberate choice, not an oversight. Multiple terms' schedule_entries
  // coexist once Summer runs alongside regular-semester data, and an
  // unrelated inactive term's late-running class (e.g. from last
  // semester) was blocking an admin from shrinking the window for the
  // term they're actually working on. Trade-off accepted: an inactive
  // term's own late entry could render clipped if that term is ever
  // reopened/re-exported later — judged lower-risk than making the
  // ceiling only ever shrink as far as the single latest class across the
  // school's entire history, which gets harder every term.
  const { data: activeTermRow } = await supabaseAdmin
    .from("academic_terms")
    .select("id")
    .eq("is_active", true)
    .maybeSingle();

  let overflowQuery = supabaseAdmin
    .from("schedule_entries")
    .select("end_time, day_of_week, subjects!subject_id(subject_code), sections!section_id(section_code)")
    .gt("end_time", newEndTime)
    .order("end_time", { ascending: false })
    .limit(6);
  if (activeTermRow?.id) overflowQuery = overflowQuery.eq("term_id", activeTermRow.id);

  const { data: overflowing, error: overflowErr } = await overflowQuery;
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
  // Only the absolute ceiling is checked here. The floor is NOT the fixed
  // MIN_GENERATION_END_TIME ("17:30") — that was the floor back when start
  // time was always 07:00, but start is now itself configurable down to
  // 06:00, which can legally pull the real floor as low as 16:30 (06:00 +
  // the 10.5h minimum gap). The real floor is always relative to whatever
  // Generation Start Time currently is, so it's enforced below, against
  // currentStartTime, instead of against a stale constant.
  if (newEndTime > MAX_GENERATION_END_TIME) {
    return { success: false, message: `Generation end time can't be later than ${fmt12(MAX_GENERATION_END_TIME)}.` };
  }

  // Deliberately NO shrink-safety guard here, unlike updateDayEndTime.
  // day_end_time protects a VISIBLE window — shrinking it could hide a
  // real, published class still showing in Manage/reports/exports, so
  // blocking that shrink is correct. generation_end_time isn't a display
  // window at all; it's only a forward-looking ceiling for the NEXT
  // generation run. Lowering it doesn't touch, hide, or orphan any
  // already-placed schedule_entries row — those stay exactly where they
  // are and stay fully visible (day_end_time is never pulled back down by
  // a generation lower, see below). And since every run is a
  // whole_term/full_regeneration (generateActions.js), anything currently
  // sitting past the new bound gets wiped and rebuilt under the new
  // ceiling on the very next run regardless — so refusing the setting
  // change "because entries exist past it" was pure friction, blocking a
  // config change that doesn't actually endanger anything. (Confirmed via
  // real use: an admin who generated once at 6:00 PM and wanted to
  // reconfigure back to 5:30 PM before the next run was being told to
  // manually move/delete classes first, for no real reason.)

  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("id, day_end_time, early_day_cutoff_time, generation_start_time")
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

  // Minimum 10.5-hour gap against the current Generation Start Time —
  // mirrored in updateGenerationDayStartTime below for the other
  // direction, and enforced again at the DB layer by
  // scheduling_day_settings_min_generation_gap_check.
  const currentStartTime = normalize(existing.generation_start_time) ?? DEFAULT_GENERATION_START_TIME;
  if (toMinutes(newEndTime) - toMinutes(currentStartTime) < MIN_GENERATION_GAP_MINUTES) {
    return {
      success: false,
      message: `Must leave at least 10 hours 30 minutes after Generation starts (currently ${fmt12(currentStartTime)}). Pick a later end time, or lower the start time first.`,
    };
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

  // Mirror image, other direction: generation_end_time is a CEILING over
  // early_day_cutoff_time (Early Start, Early End — see
  // getEarlyDayCutoffTime/updateEarlyDayCutoffTime below), the inverse of
  // the floor relationship with day_end_time above — so here it's the
  // SHRINK direction that can break the invariant, not the raise
  // direction. Shrinking generation below the currently configured cutoff
  // silently pulls the cutoff DOWN to match, same no-friction philosophy
  // as pulling day_end_time UP two lines above. Still only a
  // forward-looking generation-time rule — never touches an existing
  // schedule_entries row.
  const currentEarlyDayCutoffTime = normalize(existing.early_day_cutoff_time) ?? DEFAULT_EARLY_DAY_CUTOFF_TIME;
  const nextEarlyDayCutoffTime = currentEarlyDayCutoffTime > newEndTime ? newEndTime : currentEarlyDayCutoffTime;

  const { error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .update({
      generation_end_time:   newEndTime,
      day_end_time:          nextDayEndTime,
      early_day_cutoff_time: nextEarlyDayCutoffTime,
      updated_at:            new Date().toISOString(),
    })
    .eq("id", existing.id);
  if (error) return { success: false, message: error.message };

  return { success: true, dayEndTime: nextDayEndTime, earlyDayCutoffTime: nextEarlyDayCutoffTime };
}

// generation_start_time — the actual boundary lib/scheduling/engine.js is
// allowed to START placing classes from (see runScheduleGeneration's
// scheduleStart parameter). Unlike generation_end_time, there's no
// separate "Manage display window" counterpart for start — Manage and the
// report grids read this same value directly as their own floor (see
// lib/timeGrid.js's dayStartTime parameter), so there's nothing else to
// keep in sync here.
export async function getGenerationDayStartTime() {
  const { data, error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("generation_start_time")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.generation_start_time ? normalize(data.generation_start_time) : DEFAULT_GENERATION_START_TIME;
}

export async function updateGenerationDayStartTime(newStartTime) {
  if (newStartTime < MIN_GENERATION_START_TIME || newStartTime > MAX_GENERATION_START_TIME) {
    return { success: false, message: `Generation start time must be between ${fmt12(MIN_GENERATION_START_TIME)} and ${fmt12(MAX_GENERATION_START_TIME)}.` };
  }

  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("id, generation_end_time")
    .limit(1)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  if (!existing) {
    // Defensive only — this feature's own migration adds this column to
    // the hand-off-seeded row, so this shouldn't normally run.
    const { error } = await supabaseAdmin
      .from("scheduling_day_settings")
      .insert({ generation_start_time: newStartTime });
    if (error) return { success: false, message: error.message };
    return { success: true };
  }

  // Minimum 10.5-hour gap against the current Generation End Time —
  // mirror of the check inside updateGenerationDayEndTime above.
  const currentEndTime = normalize(existing.generation_end_time) ?? DEFAULT_GENERATION_END_TIME;
  if (toMinutes(currentEndTime) - toMinutes(newStartTime) < MIN_GENERATION_GAP_MINUTES) {
    return {
      success: false,
      message: `Must leave at least 10 hours 30 minutes before Generation ends (currently ${fmt12(currentEndTime)}). Pick an earlier start time, or raise the end time first.`,
    };
  }

  const { error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .update({ generation_start_time: newStartTime, updated_at: new Date().toISOString() })
    .eq("id", existing.id);
  if (error) return { success: false, message: error.message };

  return { success: true };
}

// Whether the generator should stop enforcing each teacher's own configured
// availability END time and instead let them be scheduled up to whatever
// generation_end_time currently is (lib/scheduling/restrictions.js's
// isWithinTeacherAvailability, threaded through via patternResolverOptions
// in lib/scheduling/engine.js). Their START time and any configured breaks
// are unaffected either way. Purely a forward-looking generation-time rule
// — flipping it never touches any existing teacher_availability or
// schedule_entries row, so unlike day_end_time/generation_end_time there's
// no shrink-safety guard to apply here.
export async function getIgnoreTeacherWindowEnd() {
  const { data, error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("ignore_teacher_window_end")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.ignore_teacher_window_end ?? false;
}

export async function updateIgnoreTeacherWindowEnd(value) {
  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  if (!existing) {
    // Defensive only — day_end_time's own hand-off migration seeds the
    // single row, so this shouldn't normally run.
    const { error } = await supabaseAdmin
      .from("scheduling_day_settings")
      .insert({ ignore_teacher_window_end: Boolean(value) });
    if (error) return { success: false, message: error.message };
    return { success: true };
  }

  const { error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .update({ ignore_teacher_window_end: Boolean(value), updated_at: new Date().toISOString() })
    .eq("id", existing.id);
  if (error) return { success: false, message: error.message };

  return { success: true };
}

// "Early Start, Early End" — a teacher with a class starting at exactly
// SCHEDULE_START (07:00) on a day can't have another class at/after
// early_day_cutoff_time that same day. This is the shared cutoff TIME only
// — whether it applies at all is a per-teacher opt-in
// (teachers.early_day_cutoff_enabled, set in Teacher Availability), not a
// global switch here. See lib/scheduling/loadBalancer.js's
// checkTeacherEligibility for the actual enforcement.
export async function getEarlyDayCutoffTime() {
  const { data, error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("early_day_cutoff_time")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.early_day_cutoff_time ? normalize(data.early_day_cutoff_time) : DEFAULT_EARLY_DAY_CUTOFF_TIME;
}

export async function updateEarlyDayCutoffTime(newTime) {
  if (newTime < MIN_EARLY_DAY_CUTOFF_TIME || newTime > MAX_GENERATION_END_TIME) {
    return { success: false, message: `Early-end cutoff must be between ${MIN_EARLY_DAY_CUTOFF_TIME} and ${MAX_GENERATION_END_TIME}.` };
  }

  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("id, generation_end_time")
    .limit(1)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  if (!existing) {
    const { error } = await supabaseAdmin
      .from("scheduling_day_settings")
      .insert({ early_day_cutoff_time: newTime });
    if (error) return { success: false, message: error.message };
    return { success: true, earlyDayCutoffTime: newTime };
  }

  // Ceiling guard, mirror-image of updateDayEndTime's floor guard: can
  // never exceed the currently configured Generation End Time. Clamped
  // silently rather than blocked — the UI's own "+30" button is already
  // disabled at this same ceiling (EarlyStartEarlyEndControl.jsx), so this
  // path is a defense-in-depth backstop for a stale-client race, not the
  // normal case. Never touches schedule_entries either way, so there's
  // nothing real a block would protect that a silent clamp doesn't.
  const ceiling = normalize(existing.generation_end_time) ?? DEFAULT_GENERATION_END_TIME;
  const clampedTime = newTime > ceiling ? ceiling : newTime;

  const { error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .update({ early_day_cutoff_time: clampedTime, updated_at: new Date().toISOString() })
    .eq("id", existing.id);
  if (error) return { success: false, message: error.message };

  return { success: true, earlyDayCutoffTime: clampedTime };
}
