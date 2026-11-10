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
      venues!venue_id(id, name, venue_type)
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
