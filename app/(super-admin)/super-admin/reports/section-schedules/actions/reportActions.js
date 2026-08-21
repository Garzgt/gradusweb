"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getEntriesForSection(sectionId, termId) {
  const { data, error } = await supabaseAdmin
    .from("schedule_entries")
    .select(`
      id, day_of_week, start_time, end_time, duration_minutes,
      section_id, subject_id, teacher_id, venue_id,
      schedule_status, is_manual, conflict_flag,
      subjects!subject_id(id, subject_code, title, color_hex, subject_type, lec_units, lab_units, credit_units),
      teachers!teacher_id(id, first_name, middle_name, last_name),
      venues!venue_id(id, name, venue_type)
    `)
    .eq("section_id", sectionId)
    .eq("term_id", termId)
    .order("day_of_week")
    .order("start_time");

  if (error) throw error;
  return data ?? [];
}

export async function getSubjectsForSection(sectionId) {
  const { data: section, error: sErr } = await supabaseAdmin
    .from("sections")
    .select("curriculum_version_id, year_level, semester")
    .eq("id", sectionId)
    .single();

  if (sErr || !section?.curriculum_version_id) return [];

  const { data, error } = await supabaseAdmin
    .from("subjects")
    .select("id, subject_code, title, color_hex, subject_type, lec_units, lab_units, credit_units")
    .eq("curriculum_version_id", section.curriculum_version_id)
    .eq("year_level", section.year_level)
    .eq("semester", section.semester)
    .order("subject_code");

  if (error) throw error;
  return data ?? [];
}
