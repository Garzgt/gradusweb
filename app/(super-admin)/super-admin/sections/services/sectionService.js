import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

export const SEMESTER_LABEL = { 1: "1st Sem", 2: "2nd Sem", 3: "Summer" };
export const YEAR_LEVEL_LABEL = {
  1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th", 6: "6th",
};

export async function getSections() {
  const { data, error } = await supabaseAdmin
    .from("sections")
    .select(
      `id, term_id, program_id, curriculum_version_id,
       section_code, year_level, semester, capacity,
       enrolled_count, saturday_blocked, is_active, created_at,
       programs (id, code, name),
       curriculum_versions (id, name),
       academic_terms (id, school_year, semester)`
    )
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function getPrograms() {
  const { data, error } = await supabaseAdmin
    .from("programs")
    .select("id, code, name")
    .order("code");
  if (error) throw error;
  return data ?? [];
}

export async function getTerms() {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function getCurriculumVersions() {
  const { data, error } = await supabaseAdmin
    .from("curriculum_versions")
    .select("id, program_id, name, is_active")
    .eq("is_active", true)
    .order("name");
  if (error) throw error;
  return data ?? [];
}

export async function createSection(payload) {
  const { data, error } = await supabaseAdmin
    .from("sections")
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateSection(id, payload) {
  const { data, error } = await supabaseAdmin
    .from("sections")
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSection(id) {
  const { error } = await supabaseAdmin.from("sections").delete().eq("id", id);
  if (error) throw error;
}

export async function toggleSectionActive(id, isActive) {
  const { error } = await supabaseAdmin
    .from("sections")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}
