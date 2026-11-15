import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { isTimeOverlap, timeToMinutes } from "../../../../../../lib/scheduling/timeSlotUtils.js";

export async function getProgramsSimple() {
  const { data, error } = await supabaseAdmin
    .from("programs")
    .select("id, code, name")
    .order("code", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getTeachersSimple() {
  const { data, error } = await supabaseAdmin
    .from("teachers")
    .select("id, first_name, last_name, employee_no, department_tags, is_active, early_day_cutoff_enabled, break_override_enabled")
    .order("last_name", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

// "Early Start, Early End" — per-teacher opt-in (see lib/scheduling/loadBalancer.js's
// checkTeacherEligibility for enforcement, lib/schedulingHours.js's
// getEarlyDayCutoffTime for the shared cutoff time every opted-in teacher
// uses). Not term-scoped — mirrors teachers.max_teaching_days/max_load_units,
// which are also plain per-teacher constants, not per-term rows.
export async function updateTeacherEarlyDayCutoffEnabled(teacherId, value) {
  if (!teacherId) return { success: false, message: "Teacher is required." };
  const { error } = await supabaseAdmin
    .from("teachers")
    .update({ early_day_cutoff_enabled: Boolean(value) })
    .eq("id", teacherId);
  if (error) return { success: false, message: error.message };
  return { success: true };
}

// Bulk variant for the overview table's multi-select — deliberately still
// requires the admin to pick specific teachers (no "select all" shortcut),
// since applying this rule to every teacher at once is what caused real
// generation slowdowns/unscheduled items; this only saves clicking into
// each teacher's own page individually for a chosen few.
export async function bulkUpdateTeachersEarlyDayCutoffEnabled(teacherIds, value) {
  if (!teacherIds?.length) return { success: false, message: "No teachers selected." };
  const { error } = await supabaseAdmin
    .from("teachers")
    .update({ early_day_cutoff_enabled: Boolean(value) })
    .in("id", teacherIds);
  if (error) return { success: false, message: error.message };
  return { success: true, count: teacherIds.length };
}

// Break Override — per-teacher opt-in (see lib/scheduling/loadBalancer.js's
// checkTeacherEligibility and engine.js's runBreakOverlapFallbackRescue for
// enforcement). Unlike Early In, Early Out there's no shared "time" setting
// to go with it — this flag on its own is the entire configuration. Opting
// in does not relax anything during normal generation; it only lets the
// last-resort fallback cross THIS teacher's break if nothing else works,
// and the placement is flagged for the admin to approve or reject.
export async function updateTeacherBreakOverrideEnabled(teacherId, value) {
  if (!teacherId) return { success: false, message: "Teacher is required." };
  const { error } = await supabaseAdmin
    .from("teachers")
    .update({ break_override_enabled: Boolean(value) })
    .eq("id", teacherId);
  if (error) return { success: false, message: error.message };
  return { success: true };
}

export async function bulkUpdateTeachersBreakOverrideEnabled(teacherIds, value) {
  if (!teacherIds?.length) return { success: false, message: "No teachers selected." };
  const { error } = await supabaseAdmin
    .from("teachers")
    .update({ break_override_enabled: Boolean(value) })
    .in("id", teacherIds);
  if (error) return { success: false, message: error.message };
  return { success: true, count: teacherIds.length };
}

export async function getTerms() {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_summer")
    .in("semester", [1, 2])
    .order("school_year", { ascending: false })
    .order("semester", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getAllAvailability() {
  const { data, error } = await supabaseAdmin
    .from("teacher_availability")
    .select("id, teacher_id, term_id, day_of_week, start_time, end_time")
    .order("day_of_week", { ascending: true })
    .order("start_time", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createAvailabilitySlot({ teacher_id, term_id, day_of_week, start_time, end_time }) {
  if (!teacher_id || !term_id) return { success: false, message: "Teacher and term are required." };
  const day = Number(day_of_week);
  if (!Number.isInteger(day) || day < 1 || day > 6)
    return { success: false, message: "Day must be Monday (1) through Saturday (6)." };
  if (!start_time || !end_time) return { success: false, message: "Start and end times are required." };
  if (end_time <= start_time) return { success: false, message: "End time must be after start time." };

  const { data: existing } = await supabaseAdmin
    .from("teacher_availability")
    .select("id")
    .eq("teacher_id", teacher_id)
    .eq("term_id", term_id)
    .eq("day_of_week", day)
    .maybeSingle();
  if (existing) return { success: false, message: "A slot already exists for this day. Remove it first." };

  const { error } = await supabaseAdmin.from("teacher_availability").insert({
    teacher_id,
    term_id,
    day_of_week: day,
    start_time,
    end_time,
  });
  if (error) return { success: false, message: error.message };
  return { success: true };
}

export async function deleteAvailabilitySlot(id) {
  // Fetched up front since there is nothing left to read back once the slot
  // row itself is deleted below — the caller needs these for the audit log.
  const { data: slot, error: fetchErr } = await supabaseAdmin
    .from("teacher_availability")
    .select("teacher_id, day_of_week")
    .eq("id", id)
    .maybeSingle();
  if (fetchErr) return { success: false, message: fetchErr.message };

  const { error } = await supabaseAdmin.from("teacher_availability").delete().eq("id", id);
  if (error) return { success: false, message: error.message };
  return { success: true, teacherId: slot?.teacher_id ?? null, dayOfWeek: slot?.day_of_week ?? null };
}

export async function clearTeacherTermAvailability(teacherId, termId) {
  if (!teacherId || !termId) return { success: false, message: "Teacher and term are required." };
  const { error } = await supabaseAdmin
    .from("teacher_availability")
    .delete()
    .eq("teacher_id", teacherId)
    .eq("term_id", termId);
  if (error) return { success: false, message: error.message };
  return { success: true };
}

// Bulk-clears every break across every day for one teacher+term — distinct
// from deleteAvailabilityBreak (one break) and clearTeacherTermAvailability
// (whole-day slots). teacher_availability_breaks has no teacher_id/term_id
// of its own (only availability_id), so this resolves this term's slot ids
// first, then deletes every break scoped to any of them in one query.
export async function clearTeacherTermBreaks(teacherId, termId) {
  if (!teacherId || !termId) return { success: false, message: "Teacher and term are required." };

  const { data: slots, error: slotsErr } = await supabaseAdmin
    .from("teacher_availability")
    .select("id")
    .eq("teacher_id", teacherId)
    .eq("term_id", termId);
  if (slotsErr) return { success: false, message: slotsErr.message };

  const slotIds = (slots ?? []).map((s) => s.id);
  if (slotIds.length === 0) return { success: true };

  const { error } = await supabaseAdmin
    .from("teacher_availability_breaks")
    .delete()
    .in("availability_id", slotIds);
  if (error) return { success: false, message: error.message };
  return { success: true };
}

// Bulk variant of clearTeacherTermBreaks above, for the overview table's
// multi-select — same resolve-slot-ids-then-delete-by-availability_id shape,
// just `.in("teacher_id", teacherIds)` instead of `.eq("teacher_id", teacherId)`.
// `count` is the number of teachers acted on (not an actual deleted-row
// count), matching the convention the other bulk functions above already use
// for their toast messages.
export async function bulkClearTeacherTermBreaks(teacherIds, termId) {
  if (!teacherIds?.length || !termId) return { success: false, message: "Teachers and term are required." };

  const { data: slots, error: slotsErr } = await supabaseAdmin
    .from("teacher_availability")
    .select("id")
    .in("teacher_id", teacherIds)
    .eq("term_id", termId);
  if (slotsErr) return { success: false, message: slotsErr.message };

  const slotIds = (slots ?? []).map((s) => s.id);
  if (slotIds.length === 0) return { success: true, count: teacherIds.length };

  const { error } = await supabaseAdmin
    .from("teacher_availability_breaks")
    .delete()
    .in("availability_id", slotIds);
  if (error) return { success: false, message: error.message };
  return { success: true, count: teacherIds.length };
}

export async function getAllBreaks() {
  const { data, error } = await supabaseAdmin
    .from("teacher_availability_breaks")
    .select("id, availability_id, start_time, end_time")
    .order("start_time", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

// skipWindowBoundsCheck defaults to false so this Availability page's own
// "Add a Break" form keeps its existing enforced behavior untouched — only
// the Manage > Teacher Schedule modal's click-to-add-break flow passes
// true, by the admin's explicit request, so an admin can mark a break
// outside a teacher's own configured hours (e.g. a before-shift errand)
// without that being treated as a validation failure. Every other rule
// still applies regardless of this flag: a real scheduled class still hard-
// blocks the break, and an overlapping existing break still gets replaced.
export async function createAvailabilityBreak({ availability_id, start_time, end_time, skipWindowBoundsCheck = false }) {
  if (!availability_id) return { success: false, message: "Availability window is required." };
  if (!start_time || !end_time) return { success: false, message: "Start and end times are required." };
  if (end_time <= start_time) return { success: false, message: "End time must be after start time." };

  const { data: window, error: winErr } = await supabaseAdmin
    .from("teacher_availability")
    .select("id, teacher_id, term_id, day_of_week, start_time, end_time")
    .eq("id", availability_id)
    .maybeSingle();
  if (winErr) return { success: false, message: winErr.message };
  if (!window) return { success: false, message: "Availability window not found." };

  // timeToMinutes, not raw string comparison — window.start_time/end_time
  // round-trip from the DB as "HH:MM:SS" while start_time/end_time here only
  // ever arrive as "HH:MM", and a plain string compare treats "07:00" as
  // LESS than "07:00:00" (a shorter string that's a prefix of a longer one
  // sorts first), which falsely rejected a break starting exactly at the
  // window's own start time.
  if (!skipWindowBoundsCheck && (timeToMinutes(start_time) < timeToMinutes(window.start_time) || timeToMinutes(end_time) > timeToMinutes(window.end_time))) {
    return { success: false, message: "Break must fall within the day's availability window." };
  }

  const { data: existing, error: exErr } = await supabaseAdmin
    .from("teacher_availability_breaks")
    .select("id, start_time, end_time")
    .eq("availability_id", availability_id);
  if (exErr) return { success: false, message: exErr.message };

  // An exact duplicate (same start AND end, down to the minute) isn't a
  // real conflict — it's the same break already set, most often hit when
  // Multi-Day Break is re-applied over days that already have it (e.g. the
  // admin widens the day selection and resubmits). Treat it as a no-op
  // success rather than an overlap failure. timeToMinutes, not raw string
  // comparison — DB rows round-trip as "HH:MM:SS" while the form only ever
  // sends "HH:MM".
  const alreadyExists = (existing ?? []).some(
    (b) => timeToMinutes(b.start_time) === timeToMinutes(start_time) &&
           timeToMinutes(b.end_time) === timeToMinutes(end_time)
  );
  if (alreadyExists) return { success: true, alreadyExists: true, teacherId: window.teacher_id, dayOfWeek: window.day_of_week };

  // A genuinely different but overlapping break (e.g. widening 12:00-1:00
  // to 12:00-2:00) replaces whatever it overlaps, rather than being
  // rejected — the admin's new time is the one they actually want; the old
  // break it overlaps is now stale by definition. Can overlap more than one
  // existing break (a wide new range spanning two old ones), so all of them
  // are removed, not just the first match.
  const overlapping = (existing ?? []).filter((b) =>
    isTimeOverlap(start_time, end_time, b.start_time, b.end_time)
  );
  if (overlapping.length > 0) {
    const { error: delErr } = await supabaseAdmin
      .from("teacher_availability_breaks")
      .delete()
      .in("id", overlapping.map((b) => b.id));
    if (delErr) return { success: false, message: delErr.message };
  }

  // Same hard-block rule as moveAvailabilityBreak — a break can't land on
  // top of an already-scheduled class. Reachable from two places now: the
  // Availability page's own Add Break form, and the Teacher Schedule
  // modal's double-click-to-add-break flow in Manage (see
  // ViewScheduleTable.jsx's handleBreakAddEndClick) — checking here once
  // covers both.
  const { data: classEntries, error: entErr } = await supabaseAdmin
    .from("schedule_entries")
    .select("id, start_time, end_time")
    .eq("teacher_id", window.teacher_id)
    .eq("term_id", window.term_id)
    .eq("day_of_week", window.day_of_week);
  if (entErr) return { success: false, message: entErr.message };

  const hasClassConflict = (classEntries ?? []).some((e) =>
    isTimeOverlap(start_time, end_time, e.start_time, e.end_time)
  );
  if (hasClassConflict) {
    return { success: false, message: "Teacher already has a class scheduled at this time." };
  }

  const { error } = await supabaseAdmin.from("teacher_availability_breaks").insert({
    availability_id,
    start_time,
    end_time,
  });
  if (error) return { success: false, message: error.message };
  return { success: true, teacherId: window.teacher_id, dayOfWeek: window.day_of_week };
}

// Moves one break to a new time within the SAME day — used by the Teacher
// Schedule modal's drag feature (Manage > eye icon > View Teacher Schedule;
// see ViewScheduleTable.jsx's handleBreakDrop), which only ever allows a
// same-day move. An UPDATE on the existing row (not delete+reinsert), so
// the break keeps its real identity. Shares createAvailabilityBreak's two
// validation rules — must fall within the day's own availability window,
// and a different break it would now overlap gets replaced (removed)
// rather than rejected — but excludes the break being moved from its own
// overlap check, which createAvailabilityBreak doesn't need to since it's
// always inserting a brand new row. Also checks the teacher's real
// schedule_entries for that day — createAvailabilityBreak doesn't, but
// this function is reachable from drag, which already has its own client-
// side check for live preview purposes — checking here once more is a
// safety net rather than trusting the drag path's client-side check alone.
export async function moveAvailabilityBreak(id, { start_time, end_time }) {
  if (!start_time || !end_time) return { success: false, message: "Start and end times are required." };
  if (end_time <= start_time) return { success: false, message: "End time must be after start time." };

  const { data: existingBreak, error: fetchErr } = await supabaseAdmin
    .from("teacher_availability_breaks")
    .select("id, availability_id")
    .eq("id", id)
    .maybeSingle();
  if (fetchErr) return { success: false, message: fetchErr.message };
  if (!existingBreak) return { success: false, message: "Break not found." };

  const { data: window, error: winErr } = await supabaseAdmin
    .from("teacher_availability")
    .select("id, teacher_id, term_id, day_of_week, start_time, end_time")
    .eq("id", existingBreak.availability_id)
    .maybeSingle();
  if (winErr) return { success: false, message: winErr.message };
  if (!window) return { success: false, message: "Availability window not found." };

  // Same timeToMinutes fix as createAvailabilityBreak — see its comment.
  if (timeToMinutes(start_time) < timeToMinutes(window.start_time) || timeToMinutes(end_time) > timeToMinutes(window.end_time)) {
    return { success: false, message: "Break must fall within the day's availability window." };
  }

  const { data: siblings, error: sibErr } = await supabaseAdmin
    .from("teacher_availability_breaks")
    .select("id, start_time, end_time")
    .eq("availability_id", existingBreak.availability_id)
    .neq("id", id);
  if (sibErr) return { success: false, message: sibErr.message };

  const overlapping = (siblings ?? []).filter((b) =>
    isTimeOverlap(start_time, end_time, b.start_time, b.end_time)
  );
  if (overlapping.length > 0) {
    const { error: delErr } = await supabaseAdmin
      .from("teacher_availability_breaks")
      .delete()
      .in("id", overlapping.map((b) => b.id));
    if (delErr) return { success: false, message: delErr.message };
  }

  const { data: classEntries, error: entErr } = await supabaseAdmin
    .from("schedule_entries")
    .select("id, start_time, end_time")
    .eq("teacher_id", window.teacher_id)
    .eq("term_id", window.term_id)
    .eq("day_of_week", window.day_of_week);
  if (entErr) return { success: false, message: entErr.message };

  const hasClassConflict = (classEntries ?? []).some((e) =>
    isTimeOverlap(start_time, end_time, e.start_time, e.end_time)
  );
  if (hasClassConflict) {
    return { success: false, message: "Teacher already has a class scheduled at this time." };
  }

  const { error } = await supabaseAdmin
    .from("teacher_availability_breaks")
    .update({ start_time, end_time })
    .eq("id", id);
  if (error) return { success: false, message: error.message };
  return { success: true, teacherId: window.teacher_id, dayOfWeek: window.day_of_week };
}

export async function deleteAvailabilityBreak(id) {
  // Fetched up front since there is nothing left to read back once the
  // break row itself is deleted below — the caller needs these for the
  // audit log.
  const { data: existingBreak } = await supabaseAdmin
    .from("teacher_availability_breaks")
    .select("availability_id")
    .eq("id", id)
    .maybeSingle();

  let teacherId = null;
  let dayOfWeek = null;
  if (existingBreak?.availability_id) {
    const { data: window } = await supabaseAdmin
      .from("teacher_availability")
      .select("teacher_id, day_of_week")
      .eq("id", existingBreak.availability_id)
      .maybeSingle();
    teacherId = window?.teacher_id ?? null;
    dayOfWeek = window?.day_of_week ?? null;
  }

  const { error } = await supabaseAdmin.from("teacher_availability_breaks").delete().eq("id", id);
  if (error) return { success: false, message: error.message };
  return { success: true, teacherId, dayOfWeek };
}
