import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getTerms() {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active")
    .in("semester", [1, 2])
    .order("school_year", { ascending: false })
    .order("semester", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getTeachersSimple() {
  const { data, error } = await supabaseAdmin
    .from("teachers")
    .select("id, first_name, middle_name, last_name, employee_no, employment_type, max_load_units, department_tags, is_active")
    .order("last_name", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getAllAssignments() {
  const { data, error } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .select("id, teacher_id, subject_id, term_id, program_id");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getSubjects() {
  const { data, error } = await supabaseAdmin
    .from("subjects")
    .select("id, subject_code, title, year_level, semester, credit_units, lec_units, lab_units, subject_type, program_id, curriculum_version_id, color_hex, is_active")
    .eq("is_active", true)
    .order("year_level", { ascending: true })
    .order("semester", { ascending: true })
    .order("subject_code", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getCurriculumVersions() {
  const { data, error } = await supabaseAdmin
    .from("curriculum_versions")
    .select("id, name, program_id, is_active")
    .eq("is_active", true)
    .order("program_id")
    .order("name");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getPrograms() {
  const { data, error } = await supabaseAdmin
    .from("programs")
    .select("id, code, name")
    .order("code", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createAssignment({ teacher_id, subject_id, term_id }) {
  if (!teacher_id || !subject_id || !term_id) {
    return { success: false, message: "Teacher, subject, and term are required." };
  }

  const { data: existing } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .select("id")
    .eq("teacher_id", teacher_id)
    .eq("subject_id", subject_id)
    .eq("term_id", term_id)
    .maybeSingle();

  if (existing) {
    return { success: false, message: "This subject is already assigned to this teacher for the selected term." };
  }

  const { data: subjectRow } = await supabaseAdmin
    .from("subjects")
    .select("program_id")
    .eq("id", subject_id)
    .single();

  const { error } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .insert({
      teacher_id,
      subject_id,
      term_id,
      program_id: subjectRow?.program_id ?? null,
    });

  if (error) return { success: false, message: error.message };
  return { success: true };
}

export async function deleteAssignment(id) {
  const { error } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .delete()
    .eq("id", id);
  if (error) return { success: false, message: error.message };
  return { success: true };
}
