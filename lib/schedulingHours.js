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
// The real, binding floor is always the LIVE generation_end_time (checked
// dynamically inside updateDayEndTime below) — this is just a quick
// pre-filter, deliberately permissive (just above zero) now that there's
// no minimum-gap rule to derive a tighter absolute floor from.
export const MIN_DAY_END_TIME     = "00:30";
// Aligned with MAX_GENERATION_END_TIME — Manage's own display ceiling no
// longer sits an hour above generation's own ceiling, same simplified
// single ceiling used everywhere else this value matters.
export const MAX_DAY_END_TIME     = "23:30";

export const DEFAULT_GENERATION_END_TIME = "17:30";
export const MAX_GENERATION_END_TIME     = "23:30"; // absolute ceiling; the floor is dynamic — see updateGenerationDayEndTime

export const DEFAULT_GENERATION_START_TIME = "07:00";
export const MIN_GENERATION_START_TIME     = "00:00";
export const MAX_GENERATION_START_TIME     = "23:00"; // one mark below the day's own ceiling, so a valid later end time always exists

export const DEFAULT_EARLY_DAY_CUTOFF_TIME = "15:00";
// The floor is dynamic (generation_start_time itself — no offset, by
// request), not a fixed clock time — see updateEarlyDayCutoffTime/
// updateGenerationDayStartTime. No fixed MAX either — the real ceiling is
// always the current generation_end_time.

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
  // Only the absolute ceiling is checked here. The floor is just "after
  // whatever Generation Start Time currently is" (enforced below, against
  // currentStartTime) — no minimum span requirement anymore, by request.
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
    .select("id, day_end_time, early_day_cutoff_time, generation_start_time, hourly_starts_only")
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

  // Plain ordering against the current Generation Start Time — mirrored in
  // updateGenerationDayStartTime below for the other direction. No minimum
  // span requirement anymore, by request (previously a 10.5-hour gap,
  // also enforced at the DB layer by
  // scheduling_day_settings_min_generation_gap_check — see this feature's
  // own migration for the matching constraint drop).
  const currentStartTime = normalize(existing.generation_start_time) ?? DEFAULT_GENERATION_START_TIME;
  if (toMinutes(newEndTime) <= toMinutes(currentStartTime)) {
    return {
      success: false,
      message: `Generation end time must be after the start time (currently ${fmt12(currentStartTime)}).`,
    };
  }

  // Mirror-image guard of updateHourlyStartsOnly's own check above — if
  // "Hourly Start Times Only" is already on, a :30 end time would silently
  // reintroduce the same inconsistency from the other direction.
  if (existing.hourly_starts_only && !newEndTime.endsWith(':00')) {
    return {
      success: false,
      message: `Can't set this to ${fmt12(newEndTime)} — Hourly Start Times Only is on, so the end time has to stay on the hour. Turn that off first, or pick a time like 5:00.`,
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
    .select("id, generation_end_time, early_day_cutoff_time, hourly_starts_only")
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

  // Plain ordering against the current Generation End Time — mirror of the
  // check inside updateGenerationDayEndTime above. No minimum span
  // requirement anymore, by request (previously a 10.5-hour gap).
  const currentEndTime = normalize(existing.generation_end_time) ?? DEFAULT_GENERATION_END_TIME;
  if (toMinutes(currentEndTime) <= toMinutes(newStartTime)) {
    return {
      success: false,
      message: `Generation start time must be before the end time (currently ${fmt12(currentEndTime)}).`,
    };
  }

  // Mirror-image guard of updateHourlyStartsOnly's own check — see
  // updateGenerationDayEndTime's identical guard for the other boundary.
  if (existing.hourly_starts_only && !newStartTime.endsWith(':00')) {
    return {
      success: false,
      message: `Can't set this to ${fmt12(newStartTime)} — Hourly Start Times Only is on, so the start time has to stay on the hour. Turn that off first, or pick a time like 7:00.`,
    };
  }

  // Mirror image of updateGenerationDayEndTime's pull-DOWN of
  // early_day_cutoff_time below: raising start can push the "Early In,
  // Early Out" cutoff's own floor (generation_start_time itself — no
  // offset, by request) past the currently configured cutoff, so push the
  // cutoff UP to match when that happens. No ceiling clamp needed —
  // newStartTime is already guaranteed to be strictly less than
  // currentEndTime by the ordering check just above, so the new floor can
  // never land at or past generation_end_time.
  const currentCutoffTime = normalize(existing.early_day_cutoff_time) ?? DEFAULT_EARLY_DAY_CUTOFF_TIME;
  const requiredCutoffFloor = newStartTime;
  const nextCutoffTime = currentCutoffTime < requiredCutoffFloor ? requiredCutoffFloor : currentCutoffTime;

  const { error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .update({
      generation_start_time: newStartTime,
      early_day_cutoff_time: nextCutoffTime,
      updated_at: new Date().toISOString(),
    })
    .eq("id", existing.id);
  if (error) return { success: false, message: error.message };

  return { success: true, earlyDayCutoffTime: nextCutoffTime };
}

// Whether the generator should stop enforcing each teacher's own configured
// availability window (both START and END) and instead let them be
// scheduled anywhere from Generation Start Time to Generation End Time
// (lib/scheduling/restrictions.js's isWithinTeacherAvailability, threaded
// through via patternResolverOptions in lib/scheduling/engine.js). Any
// configured breaks are unaffected either way. Purely a forward-looking
// generation-time rule — flipping it never touches any existing
// teacher_availability or schedule_entries row, so unlike
// day_end_time/generation_end_time there's no shrink-safety guard to apply
// here. Note this doesn't need its own "bounded by Generation Start/End
// Time" logic: the generator's own slot-generation floor/ceiling
// (lib/scheduling/timeSlotUtils.js's generateValidTimeBlocks) already never
// produces a candidate slot outside [scheduleStart, scheduleEnd] regardless
// of this flag, so bypassing the teacher-level window check can only ever
// widen a teacher's placement up to that same outer bound, never past it.
export async function getIgnoreTeacherWindow() {
  const { data, error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("ignore_teacher_window")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.ignore_teacher_window ?? false;
}

export async function updateIgnoreTeacherWindow(value) {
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
      .insert({ ignore_teacher_window: Boolean(value) });
    if (error) return { success: false, message: error.message };
    return { success: true };
  }

  const { error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .update({ ignore_teacher_window: Boolean(value), updated_at: new Date().toISOString() })
    .eq("id", existing.id);
  if (error) return { success: false, message: error.message };

  return { success: true };
}

// Forces every lecture_only subject to resolve as the single_day delivery
// pattern during generation, regardless of what's actually picked for it on
// the Subjects page — see lib/scheduling/patternResolver.js's
// getEffectiveDeliveryPattern. Deliberately does NOT touch lecture_lab
// (comlab) subjects at all; their split/combined pattern and BSIT's fixed
// 2h lecture / 3h lab split are out of scope for this flag, by explicit
// request. Same no-shrink-safety-guard reasoning as ignore_teacher_window
// above — purely forward-looking, never touches an existing schedule_entries
// row.
export async function getForceLectureSingleDay() {
  const { data, error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("force_lecture_single_day")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.force_lecture_single_day ?? false;
}

export async function updateForceLectureSingleDay(value) {
  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  if (!existing) {
    const { error } = await supabaseAdmin
      .from("scheduling_day_settings")
      .insert({ force_lecture_single_day: Boolean(value) });
    if (error) return { success: false, message: error.message };
    return { success: true };
  }

  const { error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .update({ force_lecture_single_day: Boolean(value), updated_at: new Date().toISOString() })
    .eq("id", existing.id);
  if (error) return { success: false, message: error.message };

  return { success: true };
}

// Forces every candidate time slot the generator considers, for every
// subject (lecture, comlab, everything), onto an on-the-hour start —
// lib/scheduling/timeSlotUtils.js's generateValidTimeBlocks/findFreeSlots
// skip any :30 offset when this is on. Generation-only, by explicit
// request — Manage's own manual drag-and-drop placement is a separate
// system that never shares this code and is deliberately left untouched.
export async function getHourlyStartsOnly() {
  const { data, error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("hourly_starts_only")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.hourly_starts_only ?? false;
}

export async function updateHourlyStartsOnly(value) {
  const enabling = Boolean(value);

  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("id, generation_start_time, generation_end_time")
    .limit(1)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  // Guard only matters when turning ON — if neither boundary is on the
  // hour, every candidate slot the hourly filter would keep still has to
  // fit inside [scheduleStart, scheduleEnd], and a non-hour boundary either
  // wastes the trailing/leading half hour or (for scheduleStart) makes the
  // generator silently skip the window's own first half hour entirely,
  // which reads as a bug to an admin who hasn't made that connection. See
  // updateGenerationDayStartTime/updateGenerationDayEndTime below for the
  // mirror-image guard in the other direction (changing a boundary to a
  // :30 value while this is already on).
  if (enabling) {
    const startTime = existing?.generation_start_time ? normalize(existing.generation_start_time) : DEFAULT_GENERATION_START_TIME;
    const endTime = existing?.generation_end_time ? normalize(existing.generation_end_time) : DEFAULT_GENERATION_END_TIME;
    const startOnHour = startTime.endsWith(':00');
    const endOnHour = endTime.endsWith(':00');

    if (!startOnHour || !endOnHour) {
      const badPart = !startOnHour && !endOnHour
        ? `start time (${fmt12(startTime)}) and end time (${fmt12(endTime)})`
        : !startOnHour
          ? `start time (${fmt12(startTime)})`
          : `end time (${fmt12(endTime)})`;
      return {
        success: false,
        message: `Can't turn this on — the generation ${badPart} isn't on the hour. Set it to a time like 7:00 or 5:00 first.`,
      };
    }
  }

  if (!existing) {
    const { error } = await supabaseAdmin
      .from("scheduling_day_settings")
      .insert({ hourly_starts_only: enabling });
    if (error) return { success: false, message: error.message };
    return { success: true };
  }

  const { error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .update({ hourly_starts_only: enabling, updated_at: new Date().toISOString() })
    .eq("id", existing.id);
  if (error) return { success: false, message: error.message };

  return { success: true };
}

// Manage grid display toggle -- purely visual (lib/timeGrid.js's row math
// never reads this column). See _handoff_grid_hourly_view.sql's own
// comment. No validation needed, same shape as
// getIgnoreTeacherWindow/updateIgnoreTeacherWindow above.
export async function getGridHourlyView() {
  const { data, error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("grid_hourly_view")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.grid_hourly_view ?? false;
}

export async function updateGridHourlyView(value) {
  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  if (!existing) {
    const { error } = await supabaseAdmin
      .from("scheduling_day_settings")
      .insert({ grid_hourly_view: Boolean(value) });
    if (error) return { success: false, message: error.message };
    return { success: true };
  }

  const { error } = await supabaseAdmin
    .from("scheduling_day_settings")
    .update({ grid_hourly_view: Boolean(value), updated_at: new Date().toISOString() })
    .eq("id", existing.id);
  if (error) return { success: false, message: error.message };

  return { success: true };
}

// "Early In, Early Out" — a teacher with a class starting at exactly the
// current Generation Start Time on a day can't have another class at/after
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
  // Only the absolute ceiling is checked here, before the fetch — the
  // floor is NOT a fixed clock time, it's whatever Generation Start Time
  // currently is (no offset, by request), so it's validated below instead,
  // same split updateGenerationDayEndTime already uses for its own
  // absolute-ceiling-vs-dynamic-floor check.
  if (newTime > MAX_GENERATION_END_TIME) {
    return { success: false, message: `Early-end cutoff can't be later than ${fmt12(MAX_GENERATION_END_TIME)}.` };
  }

  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("scheduling_day_settings")
    .select("id, generation_end_time, generation_start_time")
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

  // Dynamic floor: generation_start_time itself, no offset — removed by
  // request (previously start + 8 hours). A hard reject, not a clamp,
  // mirroring how this floor already behaved before the offset was
  // dropped (only the ceiling below silently clamps).
  const currentStartTime = normalize(existing.generation_start_time) ?? DEFAULT_GENERATION_START_TIME;
  if (newTime < currentStartTime) {
    return {
      success: false,
      message: `Early-end cutoff can't be earlier than Generation Start Time (${fmt12(currentStartTime)}).`,
    };
  }

  // Ceiling guard, mirror-image of updateDayEndTime's floor guard: can
  // never exceed the currently configured Generation End Time. Clamped
  // silently rather than blocked — the UI's own dropdown never offers a
  // value past this ceiling (EarlyStartEarlyEndControl.jsx), so this path
  // is a defense-in-depth backstop for a stale-client race, not the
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

// The display window every schedule grid, report, and export for this term
// should show — deliberately NEITHER the live generation_start_time/
// generation_end_time config (which the admin can change in Setup at any
// time without regenerating, so it can drift out of sync with what's
// actually in schedule_entries) NOR any one section/teacher/venue's own
// entries (most individual entities don't use the full generation window
// — a light Year 4 section might only run 9:00 AM-4:00 PM even though the
// generator was allowed 7:00 AM-5:30 PM that run, so deriving per-entity
// would show a misleadingly cropped grid). Reconstructed instead as the
// term-wide min(start_time)/max(end_time) across every schedule_entries
// row for this term — the actual window the CURRENT schedule was
// generated within, since the generator fills close to its full allowed
// range somewhere across a whole term even when any single entity doesn't.
// Falls back to the live config when the term has no entries at all yet
// (nothing generated, nothing to reconstruct from).
export async function getTermScheduleDisplayBounds(termId) {
  const { data, error } = await supabaseAdmin
    .from("schedule_entries")
    .select("start_time, end_time")
    .eq("term_id", termId);
  if (error) throw error;

  if (!data || data.length === 0) {
    const [dayStartTime, dayEndTime] = await Promise.all([
      getGenerationDayStartTime(),
      getDayEndTime(),
    ]);
    return { dayStartTime, dayEndTime };
  }

  let start = null;
  let end = null;
  for (const e of data) {
    const s = normalize(e.start_time);
    const t = normalize(e.end_time);
    if (start === null || s < start) start = s;
    if (end === null || t > end) end = t;
  }

  // day_end_time is Manage's manual "extend the grid" knob (the "Day ends
  // at" dropdown) — its whole purpose is to show empty rows past whatever's
  // actually scheduled, so it's applied as a floor here, not skipped. This
  // is NOT the same class of bug as generation_start_time/generation_end_time
  // leaking into display (the reason this function exists at all): those
  // two describe what the NEXT generation run may do and must never affect
  // what's currently shown, but day_end_time is a deliberate, already-saved
  // instruction about how tall to render the grid right now.
  //
  // The symmetric gap on the START side: with only a handful of entries
  // (e.g. right after a schedule delete, before much is manually replaced),
  // `start` above is just the earliest of however few rows exist — one
  // subject placed at 1:00 PM with nothing else yet shrinks the WHOLE grid
  // to start at 1:00 PM, hiding every empty morning row an admin would
  // still need to drop something into. Manage has no manual "day starts at"
  // knob of its own to floor against (unlike day_end_time), so the
  // generator's own configured start time is used instead — not because
  // it's "the generation window" in the sense the function's own opening
  // comment warns against leaking in, but because it's the one already-
  // trusted notion of "a normal full day" available here, same role
  // getGenerationDayStartTime already plays in the zero-entries branch
  // above.
  const [manualDayEndTime, normalDayStartTime] = await Promise.all([
    getDayEndTime(),
    getGenerationDayStartTime(),
  ]);
  if (toMinutes(manualDayEndTime) > toMinutes(end)) end = manualDayEndTime;
  if (toMinutes(normalDayStartTime) < toMinutes(start)) start = normalDayStartTime;

  return { dayStartTime: start, dayEndTime: end };
}
