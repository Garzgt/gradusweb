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
