import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getTeacherPageData() {
  const [teachersResult, programsResult] = await Promise.all([
    supabaseAdmin
      .from("teachers")
      .select("id, employee_no, first_name, middle_name, last_name, employment_type, position, designation, appointment_status, max_teaching_days, max_load_units, max_teaching_hours, department_tags, is_active, created_at")
      .order("last_name", { ascending: true }),
    supabaseAdmin
      .from("programs")
      .select("id, code, name")
      .order("code", { ascending: true }),
  ]);
  if (teachersResult.error) throw teachersResult.error;
  if (programsResult.error) throw programsResult.error;
  return { teachers: teachersResult.data ?? [], programs: programsResult.data ?? [] };
}

export async function getTeachers() {
  const { data, error } = await supabaseAdmin
    .from("teachers")
    .select("id, employee_no, first_name, middle_name, last_name, employment_type, position, designation, appointment_status, max_teaching_days, max_load_units, max_teaching_hours, department_tags, is_active, created_at")
    .order("last_name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function createTeacher(payload) {
  const { data, error } = await supabaseAdmin
    .from("teachers")
    .insert([payload])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateTeacher(id, payload) {
  const { data, error } = await supabaseAdmin
    .from("teachers")
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteTeacher(id) {
  const { error } = await supabaseAdmin.from("teachers").delete().eq("id", id);
  if (error) throw error;
}

export async function toggleTeacherActive(id, isActive) {
  const { error } = await supabaseAdmin
    .from("teachers")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}
