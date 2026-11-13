"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getEntriesForTeacher(teacherId, termId) {
  const { data, error } = await supabaseAdmin
    .from("schedule_entries")
    .select(`
      id, day_of_week, start_time, end_time, duration_minutes, session_type,
      section_id, subject_id, teacher_id, venue_id,
      schedule_status, is_manual, conflict_flag,
      subjects!subject_id(id, subject_code, title, color_hex, subject_type, lec_units, lab_units, credit_units, delivery_pattern, required_venue_subtype),
      sections!section_id(id, section_code, year_level, programs(code)),
      venues!venue_id(id, name, venue_type),
      teachers!teacher_id(id, first_name, middle_name, last_name)
    `)
    .eq("teacher_id", teacherId)
    .eq("term_id", termId)
    .order("day_of_week")
    .order("start_time");

  if (error) throw error;
  return data ?? [];
}

// Teacher break windows for the term — shown as permanent "Break Time"
// blocks on the Teacher Schedule modal's grid (ViewScheduleTable.jsx,
// teacher mode only), so a break is visible at rest instead of only as a
// purple drag-hint, and draggable to a new time within the same day. One
// teacher_availability row per day_of_week, each with 0+ nested breaks —
// flattened here into one row per (day_of_week, break) pair, which is
// exactly the shape the grid renders one block per. `id` (the break's own
// row) and the day's own window_start_time/window_end_time are included
// so the grid can both call moveAvailabilityBreakAction by id and validate
// a drop client-side without a extra round trip.
export async function getTeacherBreaksForDisplay(teacherId, termId) {
  if (!teacherId || !termId) return [];
  const { data, error } = await supabaseAdmin
    .from("teacher_availability")
    .select("day_of_week, start_time, end_time, teacher_availability_breaks(id, start_time, end_time)")
    .eq("teacher_id", teacherId)
    .eq("term_id", termId);
  if (error) throw error;

  const breaks = [];
  for (const row of data ?? []) {
    for (const b of row.teacher_availability_breaks ?? []) {
      breaks.push({
        id: b.id,
        day_of_week: row.day_of_week,
        start_time: b.start_time,
        end_time: b.end_time,
        window_start_time: row.start_time,
        window_end_time: row.end_time,
      });
    }
  }
  return breaks;
}

// This teacher's availability window per day (id + bounds), for every day
// configured — regardless of whether that day has any breaks yet. Separate
// from getTeacherBreaksForDisplay above, which only ever surfaces a day
// that already has at least one break nested under it. Needed so the
// Teacher Schedule modal's "click an empty slot to add a break" popover
// (AddBreakPopover.jsx) knows which availability_id to attach a brand new
// break to, and the window to validate it against, even on a day with zero
// breaks so far.
export async function getTeacherAvailabilityWindows(teacherId, termId) {
  if (!teacherId || !termId) return [];
  const { data, error } = await supabaseAdmin
    .from("teacher_availability")
    .select("id, day_of_week, start_time, end_time")
    .eq("teacher_id", teacherId)
    .eq("term_id", termId);
  if (error) throw error;
  return data ?? [];
}

// This teacher's own configured caps and header-display fields —
// max_load_units and max_teaching_days always have a value (DB defaults),
// max_teaching_hours is nullable (no hour cap configured). Fetched fresh by
// id rather than trusted from whatever caller opened the Teacher Schedule
// modal, since the teacher object different entry points hand it (a
// schedule_entries join, a pool item, TeacherSwitchPopover's own list)
// don't consistently carry these columns.
export async function getTeacherLoadCaps(teacherId) {
  const empty = { max_load_units: null, max_teaching_hours: null, max_teaching_days: null, employment_type: null, department_tags: [] };
  if (!teacherId) return empty;
  const { data, error } = await supabaseAdmin
    .from("teachers")
    .select("max_load_units, max_teaching_hours, max_teaching_days, employment_type, department_tags")
    .eq("id", teacherId)
    .single();
  if (error) throw error;
  return data;
}

// Same figure the Subject Assignments page shows as "Credit Units" —
// credit_units summed once per teacher_subject_assignments row for this
// term, not deduped by subject and not weighted by how many sections that
// assignment actually covers. Deliberately NOT derived from schedule_entries
// (which would count a subject once per section actually placed) — the
// admin wants the Teacher Schedule modal's Units figure to always agree with
// Subject Assignments' own number for the same teacher/term.
export async function getTeacherAssignedUnits(teacherId, termId) {
  if (!teacherId || !termId) return 0;
  const { data, error } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .select("subjects(credit_units)")
    .eq("teacher_id", teacherId)
    .eq("term_id", termId);
  if (error) throw error;
  return (data ?? []).reduce((sum, a) => sum + Number(a.subjects?.credit_units ?? 0), 0);
}
